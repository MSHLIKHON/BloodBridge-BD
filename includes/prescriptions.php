<?php
declare(strict_types=1);

/** Caller owns the transaction; shared by the original form and JSON API. */
function review_prescription(PDO $pdo,array $user,int $id,int $document,string $status,string $note):void {
    $r=bb_one($pdo,'SELECT * FROM blood_requests WHERE id=? FOR UPDATE',[$id]);
    if(!$r || !can_review_prescription($pdo,$user,$r))throw new DomainException('Prescription review access denied.');
    if(!in_array($r['status'],['Pending','Accepted'],true))throw new DomainException('This request is closed.');
    ensure_not_expired($r);$note=trim($note);
    if(!in_array($status,['Reviewed','Needs correction'],true)||$note===''||strlen($note)>500)throw new DomainException('Choose a review result and enter a reason within 500 characters.');
    $doc=bb_one($pdo,"SELECT id FROM private_documents WHERE request_id=? AND kind='Prescription' ORDER BY id DESC LIMIT 1",[$id]);
    if(!$doc)throw new DomainException('No prescription uploaded.');
    if((int)$doc['id']!==$document)throw new DomainException('A newer prescription was uploaded. Reload before reviewing.');
    bb_exec($pdo,'UPDATE blood_requests SET prescription_status=?,prescription_reviewer=?,prescription_note=? WHERE id=?',[$status,$user['id'],$note,$id]);
    bb_exec($pdo,'UPDATE private_documents SET status=?,reviewed_by=?,reviewed_at=NOW(),review_note=? WHERE id=?',[$status,$user['id'],$note,$document]);
    create_notification($pdo,(int)$r['seeker_id'],'Prescription '.$status,'Request #'.$id.': '.$note,'request_documents.php?id='.$id,'Review');
    audit_log($pdo,(int)$user['id'],'Review prescription','BloodRequest',$id,$status);
}
