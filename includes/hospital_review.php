<?php
declare(strict_types=1);

function review_hospital_staff(PDO $pdo,array $actor,int $id,string $decision,string $note):void {
    if($actor['role']!=='admin')throw new DomainException('Central administrator access required.');
    $note=trim($note);
    if($id<1||!in_array($decision,['approve','reject'],true))throw new DomainException('Invalid application or decision.');
    if(strlen($note)>500)throw new DomainException('Review note must be within 500 characters.');
    bb_transaction($pdo,function()use($pdo,$actor,$id,$decision,$note):void{
        $a=bb_one($pdo,'SELECT a.*,u.full_name,u.role,u.email_verified,u.phone_verified,h.name AS hospital_name FROM hospital_staff_applications a JOIN users u ON u.id=a.user_id JOIN hospitals h ON h.id=a.hospital_id WHERE a.id=? FOR UPDATE',[$id]);
        if(!$a||$a['status']!=='Pending')throw new DomainException('Application is not pending. Refresh the list.');
        if($a['role']!=='hospital'||(int)$a['user_id']===(int)$actor['id'])throw new DomainException('Invalid staff account for review.');
        if($decision==='approve')require_verified_hospital($pdo,(int)$a['hospital_id']);
        $status=$decision==='approve'?'Approved':'Rejected';
        $account=$decision==='reject'?'Rejected':($a['email_verified']&&$a['phone_verified']?'Active':'Pending');
        bb_exec($pdo,'UPDATE hospital_staff_applications SET status=?,reviewed_by=?,reviewed_at=NOW(),review_note=? WHERE id=?',[$status,$actor['id'],$note?:null,$id]);
        bb_exec($pdo,'UPDATE users SET account_status=?,hospital_id=? WHERE id=?',[$account,$a['hospital_id'],$a['user_id']]);
        create_notification($pdo,(int)$a['user_id'],'Hospital application '.strtolower($status),$decision==='approve'?'Your staff account is approved for '.$a['hospital_name'].'.':'Your staff application was rejected. '.$note,'hospital_login.php','Approval');
        audit_log($pdo,(int)$actor['id'],ucfirst($decision).' hospital staff','HospitalApplication',$id,$a['full_name']);
    });
}
