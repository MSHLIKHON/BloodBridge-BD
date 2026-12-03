<?php
declare(strict_types=1);
require_once __DIR__.'/../../includes/address.php';

function api_create_request(PDO $pdo,array $user,array $fields,array $upload): int
{
    if(!in_array($user['role'],['donor','seeker','hospital'],true)) throw new DomainException('Use a personal or hospital account to create a request.');
    foreach(['blood_group','source_type','urgency','patient_relation','note','division','district','upazila','document_consent'] as $key) {
        if(isset($fields[$key]) && !is_string($fields[$key])) throw new DomainException('Invalid form value.');
    }
    $group=$fields['blood_group']??'';$source=$fields['source_type']??'Donor';$urgency=$fields['urgency']??'Urgent';
    $relation=$fields['patient_relation']??'Other';$note=trim($fields['note']??'');
    $units=filter_var($fields['units']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>10]]);
    $location=address_input($fields);
    if(!in_array($group,valid_blood_groups(),true) || !in_array($source,['Donor','Blood Bank'],true) || !in_array($urgency,['Normal','Urgent','Emergency'],true)) throw new DomainException('Choose a valid blood group, source and urgency.');
    if(!$units || ($source==='Donor' && $units!==1)) throw new DomainException('Choose 1–10 units. Donor requests must be one unit.');
    if(!in_array($relation,['Self','Family','Other'],true) || ($user['role']==='hospital' && $relation==='Self')) throw new DomainException('Choose a valid patient relation.');
    if(($fields['document_consent']??'')!=='1') throw new DomainException('Prescription sharing consent is required.');
    if(strlen($note)>500 || strlen($location)>120) throw new DomainException('Location or note is too long.');
    $hospital=null;$review=null;
    if($user['role']==='hospital') {
        if($source!=='Donor') throw new DomainException('Hospital staff can create donor requests only.');
        $review=(int)$user['hospital_id'];
    } elseif($source==='Blood Bank') {
        $hospital=filter_var($fields['hospital_id']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
        if(!$hospital) throw new DomainException('Choose a verified hospital blood bank.');
        $review=$hospital;
    }
    return bb_transaction($pdo,function()use($pdo,$user,$group,$source,$urgency,$relation,$note,$units,$location,$hospital,$review,$upload):int {
        if($review && !bb_one($pdo,"SELECT id FROM hospitals WHERE id=? AND status='Verified' FOR UPDATE",[$review])) throw new DomainException('Hospital is unavailable.');
        $hours=(int)app_setting('request_expiry_hours',72);
        bb_exec($pdo,"INSERT INTO blood_requests(seeker_id,hospital_id,blood_group,location,units,urgency,source_type,note,patient_relation,review_hospital_id,prescription_status,expires_at) VALUES(?,?,?,?,?,?,?,?,?,?,'Pending',DATE_ADD(NOW(),INTERVAL $hours HOUR))",[$user['id'],$hospital,$group,$location,$units,$urgency,$source,$note?:null,$relation,$review]);
        $id=(int)$pdo->lastInsertId();
        save_private_document($pdo,(int)$user['id'],'Prescription',$upload,$id);
        request_event($pdo,$id,(int)$user['id'],'Request created');
        notify_admins($pdo,'New prescription to review','Request #'.$id.' awaits review.','request_documents.php?id='.$id);
        if($review) notify_hospital($pdo,$review,'New prescription to review','Request #'.$id.' awaits review.','request_documents.php?id='.$id);
        return $id;
    });
}
