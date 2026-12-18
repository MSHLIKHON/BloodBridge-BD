<?php
declare(strict_types=1);

function api_personal_requests(PDO $pdo,array $actor,string $scope='all',int $page=1):array
{
    if(!personal_account($actor))throw new DomainException('Personal account required.');
    if(!in_array($scope,['all','mine','donating','matching'],true)||$page<1||$page>1000)throw new DomainException('Choose a valid request view.');
    $uid=(int)$actor['id'];$profile=bb_one($pdo,'SELECT * FROM users WHERE id=?',[$uid]);
    if(!$profile||!personal_account($profile)||$profile['account_status']!=='Active')throw new DomainException('Personal account unavailable.');
    $eligible=donor_effective_status($profile)==='Eligible';
    $matching="b.seeker_id<>? AND b.source_type='Donor' AND b.blood_group=? AND b.status='Pending' AND b.prescription_status='Reviewed' AND (b.expires_at IS NULL OR b.expires_at>NOW())
        AND NOT EXISTS(SELECT 1 FROM request_responses offered WHERE offered.request_id=b.id AND offered.responder_id=? AND offered.response IN ('Interested','Selected','Accepted','Rejected'))
        AND NOT EXISTS(SELECT 1 FROM blood_requests busy WHERE busy.accepted_by=? AND busy.source_type='Donor' AND busy.status='Accepted')
        AND NOT EXISTS(SELECT 1 FROM direct_donations busy WHERE busy.donor_id=? AND busy.status IN ('Pending','Screened'))";
    $matchArgs=[$uid,$profile['blood_group']??'',$uid,$uid,$uid];
    if($scope==='mine'){$where='b.seeker_id=?';$args=[$uid];}
    elseif($scope==='donating'){$where='(b.accepted_by=? OR EXISTS(SELECT 1 FROM request_responses r WHERE r.request_id=b.id AND r.responder_id=?))';$args=[$uid,$uid];}
    elseif($scope==='matching'){$where=$eligible?$matching:'1=0';$args=$eligible?$matchArgs:[];}
    else{
        $where='(b.seeker_id=? OR b.accepted_by=? OR EXISTS(SELECT 1 FROM request_responses r WHERE r.request_id=b.id AND r.responder_id=?))';$args=[$uid,$uid,$uid];
        if($eligible){$where="($where OR ($matching))";$args=array_merge($args,$matchArgs);}
    }
    $offset=($page-1)*20;
    $rows=bb_all($pdo,"SELECT b.id,b.blood_group,b.units,b.location,b.source_type,b.urgency,b.status,b.prescription_status,b.created_at,
        (b.seeker_id=?) AS is_mine,(b.accepted_by=?) AS is_selected,
        (SELECT r.response FROM request_responses r WHERE r.request_id=b.id AND r.responder_id=? LIMIT 1) AS my_response
        FROM blood_requests b WHERE $where ORDER BY b.id DESC LIMIT 21 OFFSET $offset",array_merge([$uid,$uid,$uid],$args));
    return ['data'=>array_slice($rows,0,20),'page'=>$page,'has_more'=>count($rows)>20,'scope'=>$scope];
}

function api_personal_overview(PDO $pdo,array $actor):array
{
    if(!personal_account($actor))throw new DomainException('Personal account required.');
    $uid=(int)$actor['id'];$profile=bb_one($pdo,'SELECT * FROM users WHERE id=?',[$uid]);
    if(!$profile||!personal_account($profile)||$profile['account_status']!=='Active')throw new DomainException('Personal account unavailable.');
    $active=(int)bb_one($pdo,"SELECT COUNT(*) AS n FROM blood_requests WHERE seeker_id=? AND status IN ('Pending','Accepted') AND (expires_at IS NULL OR expires_at>NOW() OR donor_reported_at IS NOT NULL)",[$uid])['n'];
    $commitments=(int)bb_one($pdo,"SELECT COUNT(*) AS n FROM blood_requests WHERE accepted_by=? AND source_type='Donor' AND status='Accepted'",[$uid])['n']+(int)bb_one($pdo,"SELECT COUNT(*) AS n FROM direct_donations WHERE donor_id=? AND status IN ('Pending','Screened')",[$uid])['n'];
    $status=donor_effective_status($profile);
    return ['active_requests'=>$active,'active_donations'=>$commitments,'donation_enabled'=>(bool)$profile['donor_enabled'],
        'donor_status'=>$status,'can_offer'=>$status==='Eligible'&&$commitments===0,
        'donation_hint'=>$commitments?'Finish or withdraw your current donation commitment before offering again.':($status==='Eligible'?'You can offer on reviewed matching blood requests.':donor_ineligibility_message($profile)),
        'recent_requests'=>array_slice(api_personal_requests($pdo,$actor,'mine')['data'],0,3)];
}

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
    $match=personal_account($actor) && $eligible && $r['source_type']==='Donor' && $r['blood_group']===$actor['blood_group'] && $r['prescription_status']==='Reviewed' && $open;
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
    return ['is_owner'=>$owner,'is_selected'=>$selected,'my_response'=>$mine['response']??null,'id'=>$id,'blood_group'=>$r['blood_group'],'units'=>(int)$r['units'],'location'=>$r['location'],'source_type'=>$r['source_type'],'status'=>$r['status'],'progress'=>request_progress_label($r),'prescription_status'=>$r['prescription_status'],'donor_confirmed_at'=>$r['donor_confirmed_at']??null,'donor_reported_at'=>$r['donor_reported_at']??null,'selected_donor_id'=>$r['accepted_by']?(int)$r['accepted_by']:null,'responses'=>$responses,'actions'=>$allowed];
}

function api_request_respond(PDO $pdo,array $actor,int $id,string $operation,int $candidate=0): array
{
    $details=api_request_details($pdo,$actor,$id);
    if(!in_array($operation,$details['actions'],true)) throw new DomainException('This action is unavailable at the current request stage.');
    if($operation==='receipt') confirm_donor_receipt($pdo,$actor,$id);
    else request_match_action($pdo,$actor,$id,$operation,$candidate);
    return api_request_details($pdo,$actor,$id);
}
