<?php
declare(strict_types=1);
function api_admin_account(PDO $pdo,array $actor,int $id,string $operation):void {
    if($actor['role']!=='admin')throw new DomainException('Central administrator access required.');
    if(!in_array($operation,['activate','block','unlock'],true))throw new DomainException('Invalid account action.');
    bb_transaction($pdo,function()use($pdo,$actor,$id,$operation):void{
        $target=bb_one($pdo,'SELECT * FROM users WHERE id=? FOR UPDATE',[$id]);if(!$target)throw new DomainException('Account unavailable.');
        if($id===(int)$actor['id']&&$operation==='block')throw new DomainException('You cannot block your own administrator account.');
        if($operation==='activate'){
            if(!$target['email_verified']||!$target['phone_verified'])throw new DomainException('Contact verification must be completed first.');
            if($target['role']==='hospital'){
                require_verified_hospital($pdo,(int)$target['hospital_id']);
                if(!bb_one($pdo,"SELECT id FROM hospital_staff_applications WHERE user_id=? AND status='Approved'",[$id]))throw new DomainException('Hospital staff application approval is required.');
            }
        }
        if($operation==='unlock')bb_exec($pdo,'UPDATE users SET failed_login_attempts=0,locked_until=NULL WHERE id=?',[$id]);
        else{
            $status=$operation==='activate'?'Active':'Blocked';bb_exec($pdo,'UPDATE users SET account_status=?,failed_login_attempts=0,locked_until=NULL WHERE id=?',[$status,$id]);
            create_notification($pdo,$id,'Account status updated','Your account is now '.$status.'.','login.php','Account');
        }
        audit_log($pdo,(int)$actor['id'],'Admin account '.$operation,'User',$id);
    });
}
