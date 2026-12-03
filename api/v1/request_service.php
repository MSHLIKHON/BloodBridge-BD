<?php
declare(strict_types=1);

/** Read only the request information this account may see. */
function api_request_details(PDO $pdo, array $actor, int $id): array
{
    $r=bb_one($pdo,'SELECT * FROM blood_requests WHERE id=?',[$id]);
    if(!$r) throw new DomainException('Request unavailable.');
    $uid=(int)$actor['id'];$owner=(int)$r['seeker_id']===$uid;
    $selected=(int)($r['accepted_by']??0)===$uid;
    $profile=bb_one($pdo,'SELECT * FROM users WHERE id=?',[$uid]);
    $mine=bb_one($pdo,'SELECT response FROM request_responses WHERE request_id=? AND responder_id=?',[$id,$uid]);
    $assigned=$actor['role']==='hospital' && in_array((int)$actor['hospital_id'],[(int)($r['hospital_id']??0),(int)($r['review_hospital_id']??0)],true);
    $open=$r['status']==='Pending' && (empty($r['expires_at']) || strtotime($r['expires_at'])>time());
    $eligible=$profile && donor_effective_status($profile)==='Eligible';
    $match=$actor['role']==='donor' && $eligible && $r['source_type']==='Donor' && $r['blood_group']===$actor['blood_group'] && $r['prescription_status']==='Reviewed' && $open;
    if(!$owner && !$selected && !$mine && !$assigned && !$match && $actor['role']!=='admin') throw new DomainException('Request unavailable.');
    $allowed=[];
    $active=in_array($r['status'],['Pending','Accepted'],true) && (empty($r['expires_at']) || strtotime($r['expires_at'])>time() || !empty($r['donor_reported_at']));
    if($r['source_type']==='Donor' && $active && $actor['role']!=='admin') {
        if($match && !$owner && ($mine['response']??'')!=='Interested') $allowed[]='interest';
        if(!$owner && ($mine['response']??'')==='Interested' && !$selected) $allowed[]='withdraw';
        if($selected && $r['status']==='Accepted') {
            if(empty($r['donor_reported_at'])) $allowed[]='withdraw';
            if($eligible && $r['prescription_status']==='Reviewed') {
                if(empty($r['donor_confirmed_at'])) $allowed[]='confirm';
                elseif(empty($r['donor_reported_at'])) $allowed[]='donated';
            }
        }
        if($owner && $r['status']==='Pending' && $r['prescription_status']==='Reviewed') $allowed[]='select';
        if($owner && $r['status']==='Accepted' && $r['prescription_status']==='Reviewed' && !empty($r['donor_confirmed_at']) && !empty($r['donor_reported_at'])) $allowed[]='receipt';
    }
    $responses=[];
    if($owner || $actor['role']==='admin') {
        $rows=bb_all($pdo,'SELECT responder_id,response FROM request_responses WHERE request_id=? ORDER BY responder_id',[$id]);
        foreach($rows as $row) $responses[]=['donor_id'=>(int)$row['responder_id'],'label'=>'Donor #'.(int)$row['responder_id'],'response'=>$row['response']];
    } elseif($mine) $responses[]=['donor_id'=>$uid,'label'=>'Your response','response'=>$mine['response']];
    return ['id'=>$id,'blood_group'=>$r['blood_group'],'units'=>(int)$r['units'],'location'=>$r['location'],'source_type'=>$r['source_type'],'status'=>$r['status'],'progress'=>request_progress_label($r),'prescription_status'=>$r['prescription_status'],'donor_confirmed_at'=>$r['donor_confirmed_at']??null,'donor_reported_at'=>$r['donor_reported_at']??null,'selected_donor_id'=>$r['accepted_by']?(int)$r['accepted_by']:null,'responses'=>$responses,'actions'=>$allowed];
}

function api_request_respond(PDO $pdo,array $actor,int $id,string $operation,int $candidate=0): array
{
    $details=api_request_details($pdo,$actor,$id);
    if(!in_array($operation,$details['actions'],true)) throw new DomainException('This action is unavailable at the current request stage.');
    if($operation==='receipt') confirm_donor_receipt($pdo,$actor,$id);
    else request_match_action($pdo,$actor,$id,$operation,$candidate);
    return api_request_details($pdo,$actor,$id);
}
