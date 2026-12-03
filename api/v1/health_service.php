<?php
declare(strict_types=1);
function api_health_upload(PDO $pdo,array $actor,array $fields,array $upload):int {
    if(!personal_account($actor))throw new DomainException('Only personal accounts may upload their own reports.');
    $limits=['test_name'=>120,'test_value'=>40,'test_unit'=>30,'test_date'=>10,'lab_name'=>160];$data=[];
    foreach($limits as $key=>$limit){$value=$fields[$key]??'';if(!is_string($value)||strlen($value)>$limit)throw new DomainException('Invalid report details.');$data[$key]=trim($value);}
    if($data['test_name']===''||!valid_past_date($data['test_date']))throw new DomainException('Report name and a valid past test date are required.');
    if(strtolower($data['test_name'])==='hemoglobin'&&(!is_numeric($data['test_value'])||(float)$data['test_value']<=0||(float)$data['test_value']>30||$data['test_unit']!=='g/dL'))throw new DomainException('Hemoglobin requires a value above 0 and at most 30, with unit g/dL.');
    return bb_transaction($pdo,function()use($pdo,$actor,$data,$upload):int{
        if(!bb_one($pdo,'SELECT id FROM users WHERE id=? FOR UPDATE',[$actor['id']]))throw new DomainException('Account unavailable.');
        return save_private_document($pdo,(int)$actor['id'],'Health',$upload,null,['name'=>$data['test_name'],'value'=>$data['test_value'],'unit'=>$data['test_unit'],'date'=>$data['test_date'],'lab'=>$data['lab_name']]);
    });
}
function api_health_change(PDO $pdo,array $actor,array $input):void {
    if(!personal_account($actor))throw new DomainException('Use a personal account for health preferences.');
    bb_transaction($pdo,function()use($pdo,$actor,$input):void{
        $owner=bb_one($pdo,'SELECT * FROM users WHERE id=? FOR UPDATE',[$actor['id']]);if(!$owner)throw new DomainException('Account unavailable.');
        $operation=$input['operation']??'';
        if($operation==='preferences'){
            $blood=$input['blood_group']??'';$enabled=$input['donor_enabled']??null;$reminders=$input['reminders_enabled']??null;
            if(!is_string($blood)||!is_bool($enabled)||!is_bool($reminders)||($blood!==''&&!in_array($blood,valid_blood_groups(),true))||($enabled&&$blood===''))throw new DomainException('Valid blood group and donation/reminder choices required.');
            if(($owner['blood_group']!==($blood?:null)||!$enabled)&&(bb_one($pdo,"SELECT id FROM direct_donations WHERE donor_id=? AND status IN ('Pending','Screened')",[$actor['id']])||bb_one($pdo,"SELECT id FROM blood_requests WHERE accepted_by=? AND source_type='Donor' AND status='Accepted'",[$actor['id']])))throw new DomainException('Resolve your active donation commitment first.');
            if($owner['blood_group']!==($blood?:null))bb_exec($pdo,"UPDATE users SET screening_status='Pending',verified_by_hospital=0 WHERE id=?",[$actor['id']]);
            bb_exec($pdo,'UPDATE users SET blood_group=?,donor_enabled=?,reminders_enabled=? WHERE id=?',[$blood?:null,(int)$enabled,(int)$reminders,$actor['id']]);
        }elseif(in_array($operation,['grant','revoke'],true)){
            $hospital=filter_var($input['hospital_id']??0,FILTER_VALIDATE_INT);if(!$hospital||$hospital<1)throw new DomainException('Choose a hospital.');
            if($operation==='grant'){require_verified_hospital($pdo,$hospital);if(($input['consent']??false)!==true)throw new DomainException('Explicit hospital access consent required.');bb_exec($pdo,'INSERT INTO health_access(donor_id,hospital_id) VALUES(?,?) ON DUPLICATE KEY UPDATE granted_at=NOW()',[$actor['id'],$hospital]);}
            else bb_exec($pdo,'DELETE FROM health_access WHERE donor_id=? AND hospital_id=?',[$actor['id'],$hospital]);
        }else throw new DomainException('Invalid health action.');
        audit_log($pdo,(int)$actor['id'],'Health '.$operation,'User',(int)$actor['id']);
    });
}
