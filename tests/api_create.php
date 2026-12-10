<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli') exit('CLI only');
$name='bb_qa_'.bin2hex(random_bytes(6));putenv('BLOODBRIDGE_DB_NAME='.$name);
require_once __DIR__.'/../includes/auth.php';
require_once __DIR__.'/../api/v1/create_service.php';
require_once __DIR__.'/../api/v1/request_service.php';
require_once __DIR__.'/../includes/prescriptions.php';
set_exception_handler(function(Throwable $e):void{fwrite(STDERR,$e->getMessage().PHP_EOL);exit(1);});
$created=false;$failed=false;
function create_check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException('FAIL: '.$label);echo 'PASS: '.$label.PHP_EOL;}
function create_denied(callable $work):bool{try{$work();return false;}catch(DomainException $e){return true;}}
try {
    $server=db(true);
    if($server->query("SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=".$server->quote($name))->fetchColumn()) throw new RuntimeException('Refusing existing database');
    $server->exec('CREATE DATABASE `'.$name.'`');$created=true;
    $_SERVER['REQUEST_METHOD']='POST';$_SERVER['REMOTE_ADDR']='127.0.0.1';$_POST=['csrf_token'=>csrf_token()];
    ob_start();require __DIR__.'/../setup.php';ob_end_clean();
    create_check($success===true,'Disposable installer');$pdo=db();
    $seeker=bb_one($pdo,"SELECT * FROM users WHERE email='seeker@bloodbridge.test'");
    $donor=bb_one($pdo,"SELECT * FROM users WHERE email='donor@bloodbridge.test'");
    $hospital=bb_one($pdo,"SELECT * FROM users WHERE email='hospital@bloodbridge.test'");
    $data=['blood_group'=>'A+','source_type'=>'Donor','urgency'=>'Urgent','units'=>'1','patient_relation'=>'Other','division'=>'Dhaka','district'=>'Dhaka','upazila'=>'Badda','document_consent'=>'1'];
    $upload=['data'=>"%PDF-1.4\nFictional QA document",'mime'=>'application/pdf','size'=>32,'filename'=>'document.pdf'];
    $donorRequest=api_create_request($pdo,$donor,$data,$upload);
    create_check((int)bb_one($pdo,'SELECT seeker_id FROM blood_requests WHERE id=?',[$donorRequest])['seeker_id']===(int)$donor['id'],'Donor can request blood with the same account');
    create_check(create_denied(fn()=>api_create_request($pdo,$seeker,array_replace($data,['document_consent'=>'']),$upload)),'Consent required');
    create_check(create_denied(fn()=>api_create_request($pdo,$seeker,array_replace($data,['units'=>'2']),$upload)),'One-unit donor rule');
    create_check(create_denied(fn()=>api_create_request($pdo,$seeker,array_replace($data,['upazila'=>'Invalid area']),$upload)),'Location hierarchy validated');
    $id=api_create_request($pdo,$seeker,$data,$upload);
    $row=bb_one($pdo,'SELECT * FROM blood_requests WHERE id=?',[$id]);
    create_check($row['prescription_status']==='Pending' && (int)$row['seeker_id']===(int)$seeker['id'],'Request saved for review');
    create_check((int)bb_one($pdo,'SELECT COUNT(*) AS n FROM private_documents WHERE request_id=?',[$id])['n']===1,'Private prescription stored');
    $hid=api_create_request($pdo,$hospital,$data,$upload);
    create_check((int)bb_one($pdo,'SELECT review_hospital_id FROM blood_requests WHERE id=?',[$hid])['review_hospital_id']===(int)$hospital['hospital_id'],'Hospital review assignment forced');
    $bank=array_replace($data,['source_type'=>'Blood Bank','hospital_id'=>(string)$hospital['hospital_id'],'units'=>'2']);
    $bid=api_create_request($pdo,$seeker,$bank,$upload);
    create_check((int)bb_one($pdo,'SELECT units FROM blood_requests WHERE id=?',[$bid])['units']===2,'Bank request supports quantity');
    create_check(create_denied(fn()=>api_create_request($pdo,$hospital,$bank,$upload)),'Hospital bank-source creation denied');
    $admin=bb_one($pdo,"SELECT * FROM users WHERE email='admin@bloodbridge.test'");
    $doc=(int)bb_one($pdo,'SELECT id FROM private_documents WHERE request_id=? ORDER BY id DESC LIMIT 1',[$id])['id'];
    $review=fn($actor,$rid,$did,$note='QA prescription checked')=>bb_transaction($pdo,fn()=>review_prescription($pdo,$actor,$rid,$did,'Reviewed',$note));
    create_check(create_denied(fn()=>$review($seeker,$id,$doc)),'Request owner cannot self-review');
    create_check(create_denied(fn()=>$review($donor,$id,$doc)),'Donor cannot review prescription');
    create_check(create_denied(fn()=>$review($hospital,$id,$doc)),'Unassigned hospital review denied');
    create_check(create_denied(fn()=>$review($admin,$id,$doc,'')),'Review reason required');
    $review($admin,$id,$doc);
    create_check(bb_one($pdo,'SELECT prescription_status FROM blood_requests WHERE id=?',[$id])['prescription_status']==='Reviewed','Central admin can review latest document');
    $newDoc=save_private_document($pdo,(int)$seeker['id'],'Prescription',$upload,$id);
    create_check(create_denied(fn()=>$review($admin,$id,$doc)),'Stale document review rejected');
    $review($admin,$id,$newDoc);
    $hospitalDoc=(int)bb_one($pdo,'SELECT id FROM private_documents WHERE request_id=?',[$hid])['id'];
    create_check(create_denied(fn()=>$review($hospital,$hid,$hospitalDoc)),'Hospital cannot review own patient request');
    $bankDoc=(int)bb_one($pdo,'SELECT id FROM private_documents WHERE request_id=?',[$bid])['id'];$review($hospital,$bid,$bankDoc);
    create_check(bb_one($pdo,'SELECT prescription_status FROM blood_requests WHERE id=?',[$bid])['prescription_status']==='Reviewed','Assigned hospital can review external request');
    bb_exec($pdo,"UPDATE blood_requests SET status='Completed' WHERE id=?",[$id]);
    create_check(create_denied(fn()=>$review($admin,$id,$newDoc)),'Closed request cannot be reviewed');
    $before=(int)$pdo->query('SELECT COUNT(*) FROM blood_requests')->fetchColumn();
    while((int)bb_one($pdo,'SELECT COUNT(*) AS n FROM private_documents WHERE owner_id=?',[$seeker['id']])['n']<50)save_private_document($pdo,(int)$seeker['id'],'Health',$upload);
    create_check(create_denied(fn()=>api_create_request($pdo,$seeker,$data,$upload)),'Document quota failure handled');
    create_check((int)$pdo->query('SELECT COUNT(*) FROM blood_requests')->fetchColumn()===$before,'Failed upload transaction leaves no request');
    // An eligible personal account keeps its seeker role when offering blood.
    bb_exec($pdo,"UPDATE users SET role='seeker',blood_group='A+',donor_enabled=1,is_available=1,screening_status='Eligible',last_donation_date=NULL WHERE id=?",[$donor['id']]);
    bb_exec($pdo,"UPDATE blood_requests SET status='Cancelled' WHERE accepted_by=? AND status='Accepted'",[$donor['id']]);
    bb_exec($pdo,"UPDATE direct_donations SET status='Cancelled' WHERE donor_id=? AND status IN ('Pending','Screened')",[$donor['id']]);
    $personal=bb_one($pdo,'SELECT * FROM users WHERE id=?',[$donor['id']]);
    $review($admin,$hid,$hospitalDoc);
    api_request_respond($pdo,$personal,$hid,'interest');
    create_check(bb_one($pdo,'SELECT response FROM request_responses WHERE request_id=? AND responder_id=?',[$hid,$personal['id']])['response']==='Interested','MySQL seeker can offer on matching reviewed request');
    create_check(bb_one($pdo,'SELECT role FROM users WHERE id=?',[$personal['id']])['role']==='seeker','MySQL donation offer preserves seeker role');

}catch(Throwable $e){fwrite(STDERR,$e->getMessage().PHP_EOL);$failed=true;}
finally{if($created && preg_match('/^bb_qa_[a-f0-9]{12}$/',$name)){$server->exec('DROP DATABASE `'.$name.'`');echo 'Removed disposable QA database.'.PHP_EOL;}}
exit($failed?1:0);
