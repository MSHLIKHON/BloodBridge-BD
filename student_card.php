<?php
declare(strict_types=1);
require_once __DIR__.'/includes/auth.php';
require_once __DIR__.'/includes/student_cards.php';
require_login();
$id=(int)($_GET['membership_id']??0);$pdo=db();
$card=student_card_metadata($pdo,current_user(),$id);
if(!$card){http_response_code(404);exit('Student ID card unavailable.');}
audit_log($pdo,(int)current_user()['id'],'Read student ID card','InstitutionMembership',$id,'Private verification evidence');
$data=bb_one($pdo,'SELECT file_data FROM institution_student_cards WHERE membership_id=?',[$id]);
$extension=['image/jpeg'=>'jpg','image/png'=>'png','application/pdf'=>'pdf'][$card['mime_type']];
header('Content-Type: '.$card['mime_type']);
header('Content-Disposition: attachment; filename="student-id-card.'.$extension.'"');
header('Content-Length: '.$card['size_bytes']);
header('Cache-Control: private, no-store, max-age=0');
header('Pragma: no-cache');
header('X-Content-Type-Options: nosniff');
header("Content-Security-Policy: sandbox; default-src 'none'");
echo $data['file_data'];
