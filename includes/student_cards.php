<?php
declare(strict_types=1);
require_once __DIR__.'/institutions.php';

/** Student identity evidence stays separate from medical documents and directories. */
function save_student_card(PDO $pdo,int $membership,array $upload):void {
    $data=$upload['data']??null;
    if(!is_string($data)||strlen($data)===0||strlen($data)>2*1024*1024)throw new DomainException('Choose a student ID card up to 2 MB.');
    $mime=(new finfo(FILEINFO_MIME_TYPE))->buffer($data);
    if(!in_array($mime,['image/jpeg','image/png','application/pdf'],true))throw new DomainException('Student ID card must be an actual JPG, PNG or PDF.');
    if(str_starts_with($mime,'image/')&&@getimagesizefromstring($data)===false)throw new DomainException('Student ID image is not valid.');
    if($mime==='application/pdf'&&!str_starts_with($data,'%PDF-'))throw new DomainException('Student ID PDF is not valid.');
    $member=bb_one($pdo,"SELECT id,user_id FROM institution_memberships WHERE id=? AND member_role='Student'",[$membership]);
    if(!$member)throw new DomainException('Student membership unavailable.');
    bb_exec($pdo,'INSERT INTO institution_student_cards(membership_id,mime_type,size_bytes,file_data) VALUES(?,?,?,?)',[$membership,$mime,strlen($data),$data]);
    audit_log($pdo,(int)$member['user_id'],'Upload student ID card','InstitutionMembership',$membership,'Private university verification evidence');
}

function student_card_metadata(PDO $pdo,array $viewer,int $membership):?array {
    if(($viewer['account_status']??'')!=='Active')return null;
    $member=bb_one($pdo,'SELECT id,user_id,institution_id FROM institution_memberships WHERE id=?',[$membership]);
    if(!$member)return null;
    if((int)$member['user_id']!==(int)$viewer['id']&&!institution_admin($pdo,$viewer,(int)$member['institution_id']))return null;
    return bb_one($pdo,'SELECT membership_id,mime_type,size_bytes FROM institution_student_cards WHERE membership_id=?',[$membership]);
}
