<?php
declare(strict_types=1);
require_once __DIR__.'/../../includes/institutions.php';

function institution_route(string $action,array $user,array $input):void {
    $pdo=db();
    if($action==='institution_clubs')respond(['data'=>bb_all($pdo,"SELECT c.id,c.name,i.name AS institution_name FROM institution_clubs ic JOIN clubs c ON c.id=ic.club_id JOIN institutions i ON i.id=ic.institution_id WHERE i.status='Active' AND c.status='Approved' AND ic.institution_id=? ORDER BY c.name",[(int)($_GET['institution_id']??0)])]);
    if($action==='affiliations')respond(['data'=>bb_all($pdo,'SELECT m.id,m.institution_id,i.name,i.kind,i.status AS institution_status,m.member_role,m.status,EXISTS(SELECT 1 FROM institution_student_cards c WHERE c.membership_id=m.id) AS has_student_card FROM institution_memberships m JOIN institutions i ON i.id=m.institution_id WHERE m.user_id=? ORDER BY i.name',[$user['id']]),'public_listing'=>(bool)(bb_one($pdo,'SELECT is_public FROM directory_preferences WHERE user_id=?',[$user['id']])['is_public']??false)]);
    if($action==='directory_consent') {
        if(!personal_account($user) || !is_bool($input['enabled']??null))respond(['error'=>'A personal account and true/false choice are required.'],422);
        bb_exec($pdo,'INSERT INTO directory_preferences(user_id,is_public) VALUES(?,?) ON DUPLICATE KEY UPDATE is_public=VALUES(is_public)',[$user['id'],(int)$input['enabled']]);
        respond(['success'=>true]);
    }
    if($action==='institution_join') {
        $id=filter_var($input['institution_id']??0,FILTER_VALIDATE_INT);$ref=$input['reference']??'';
        if(!$id||!is_string($ref))respond(['error'=>'Choose an institution and reference.'],422);
        institution_join($pdo,$user,$id,trim($ref));respond(['success'=>true],201);
    }
    if($action==='institution_members') {
        $id=(int)($_GET['institution_id']??0);
        if(!institution_admin($pdo,$user,$id))respond(['error'=>'Institution administrator access required.'],403);
        $members=bb_all($pdo,'SELECT m.id,m.user_id,u.full_name,m.member_role,m.status,m.student_reference,EXISTS(SELECT 1 FROM institution_student_cards c WHERE c.membership_id=m.id) AS has_student_card FROM institution_memberships m JOIN users u ON u.id=m.user_id WHERE m.institution_id=? ORDER BY m.id DESC LIMIT 100',[$id]);
        foreach($members as &$member){$member['can_review']=(int)$member['user_id']!==(int)$user['id']&&($member['member_role']!=='Administrator'||$user['role']==='admin');unset($member['user_id']);}unset($member);
        respond(['data'=>$members]);
    }
    if($action==='institution_review') {
        if(!is_string($input['decision']??null)||!is_string($input['note']??null))respond(['error'=>'Decision and reason required.'],422);
        institution_review($pdo,$user,(int)($input['membership_id']??0),$input['decision'],$input['note']);respond(['success'=>true]);
    }
    if($user['role']!=='admin')respond(['error'=>'Central administrator access required.'],403);
    if($action==='club_choices')respond(['data'=>bb_all($pdo,"SELECT id,name FROM clubs WHERE status='Approved' ORDER BY name")]);
    if($action==='institution_club_link'){
        $id=(int)($input['institution_id']??0);$club=(int)($input['club_id']??0);
        if(!bb_one($pdo,"SELECT id FROM institutions WHERE id=? AND status='Active'",[$id])||!bb_one($pdo,"SELECT id FROM clubs WHERE id=? AND status='Approved'",[$club]))throw new DomainException('Verified institution and approved club required.');
        bb_exec($pdo,'INSERT INTO institution_clubs(club_id,institution_id,linked_by) VALUES(?,?,?) ON DUPLICATE KEY UPDATE institution_id=VALUES(institution_id),linked_by=VALUES(linked_by)',[$club,$id,$user['id']]);
        audit_log($pdo,(int)$user['id'],'Link university club','Institution',$id,'Club #'.$club);respond(['success'=>true]);
    }
    if($action==='institution_registry')respond(['data'=>bb_all($pdo,'SELECT id,name,kind,status FROM institutions ORDER BY name')]);
    if($action==='institution_status'){
        $id=(int)($input['institution_id']??0);$state=$input['status']??'';$note=$input['note']??'';
        if(!in_array($state,['Active','Suspended'],true)||!is_string($note)||trim($note)===''||strlen($note)>500)throw new DomainException('Status and review reason required.');
        bb_transaction($pdo,function()use($pdo,$id,$state,$note,$user):void{
            if(!bb_one($pdo,'SELECT id FROM institutions WHERE id=? FOR UPDATE',[$id]))throw new DomainException('Institution unavailable.');
            bb_exec($pdo,'UPDATE institutions SET status=? WHERE id=?',[$state,$id]);audit_log($pdo,(int)$user['id'],'Change institution status','Institution',$id,$state.': '.$note);
        });respond(['success'=>true]);
    }
    if($action==='institution_create') {
        $name=$input['name']??'';$ref=$input['reference']??'';$kind=$input['kind']??'University';
        if(!is_string($name)||!is_string($ref)||strlen(trim($name))<3||strlen($name)>160||trim($ref)===''||strlen($ref)>255||!in_array($kind,['University','Organization'],true))respond(['error'=>'Valid institution name, kind and verification reference required.'],422);
        if(bb_one($pdo,'SELECT id FROM institutions WHERE name=?',[trim($name)]))throw new DomainException('This institution already exists.');
        bb_exec($pdo,'INSERT INTO institutions(name,kind,reference,created_by) VALUES(?,?,?,?)',[trim($name),$kind,$ref,$user['id']]);
        $id=(int)$pdo->lastInsertId();audit_log($pdo,(int)$user['id'],'Create verified institution','Institution',$id,$ref);respond(['id'=>$id],201);
    }
    if($action==='institution_admin_assign') {
        $id=(int)($input['institution_id']??0);$email=$input['email']??'';
        if(!is_string($email))respond(['error'=>'Valid personal account email required.'],422);
        $person=bb_one($pdo,"SELECT id FROM users WHERE email=? AND role IN ('donor','seeker') AND account_status='Active'",[strtolower(trim($email))]);
        if(!$person || !bb_one($pdo,"SELECT id FROM institutions WHERE id=? AND status='Active'",[$id]))throw new DomainException('Active personal account and institution required.');
        bb_exec($pdo,"INSERT INTO institution_memberships(institution_id,user_id,member_role,status,reviewed_by,review_note) VALUES(?,?,'Administrator','Approved',?,'Assigned by central administrator') ON DUPLICATE KEY UPDATE member_role='Administrator',status='Approved',reviewed_by=VALUES(reviewed_by)",[$id,$person['id'],$user['id']]);
        audit_log($pdo,(int)$user['id'],'Assign institution administrator','Institution',$id,'User #'.$person['id']);respond(['success'=>true]);
    }
}
