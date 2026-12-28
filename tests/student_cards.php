<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit('CLI only');
$name='bb_qa_'.bin2hex(random_bytes(6));putenv('BLOODBRIDGE_DB_NAME='.$name);
require_once __DIR__.'/../includes/auth.php';
require_once __DIR__.'/../includes/student_cards.php';
$created=false;$failed=false;$process=null;$log=null;$checks=0;
function card_check(bool $ok,string $label):void{global $checks;if(!$ok)throw new RuntimeException('FAIL: '.$label);$checks++;echo 'PASS: '.$label.PHP_EOL;}
function card_denied(callable $f):bool{try{$f();return false;}catch(DomainException $e){return true;}}
function card_http(string $url,array &$cookies,string $method='GET',string $body='',array $headers=[]):array{
    if($cookies)$headers[]='Cookie: '.implode('; ',array_map(fn($k,$v)=>$k.'='.$v,array_keys($cookies),$cookies));
    $context=stream_context_create(['http'=>['method'=>$method,'header'=>implode("\r\n",$headers),'content'=>$body,'ignore_errors'=>true,'follow_location'=>0,'timeout'=>10]]);
    $data=@file_get_contents($url,false,$context);$responseHeaders=$http_response_header??[];
    foreach($responseHeaders as $header)if(preg_match('/^Set-Cookie: ([^=]+)=([^;]*)/i',$header,$match))$cookies[$match[1]]=$match[2];
    preg_match('/HTTP\/\S+ (\d+)/',$responseHeaders[0]??'',$status);
    return ['status'=>(int)($status[1]??0),'body'=>$data,'headers'=>$responseHeaders];
}
function card_multipart(array $fields,?string $file):array{
    $boundary='bb'.bin2hex(random_bytes(12));$body='';
    foreach($fields as $key=>$value)$body.="--$boundary\r\nContent-Disposition: form-data; name=\"$key\"\r\n\r\n$value\r\n";
    if($file!==null)$body.="--$boundary\r\nContent-Disposition: form-data; name=\"student_card\"; filename=\"fictional-card.png\"\r\nContent-Type: image/png\r\n\r\n".$file."\r\n";
    return [$body."--$boundary--\r\n",['Content-Type: multipart/form-data; boundary='.$boundary]];
}
try{
    $server=db(true);if(bb_one($server,'SELECT COUNT(*) AS n FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[$name])['n'])throw new RuntimeException('Existing QA database');
    $server->exec('CREATE DATABASE `'.$name.'`');$created=true;
    $_SERVER['REQUEST_METHOD']='POST';$_SERVER['REMOTE_ADDR']='127.0.0.1';$_POST=['csrf_token'=>csrf_token()];ob_start();require __DIR__.'/../setup.php';ob_end_clean();card_check($success===true,'Disposable native installation');$pdo=db();migrate_institutions($pdo);
    $actor=fn($name)=>bb_one($pdo,'SELECT * FROM users WHERE email=?',[$name.'@bloodbridge.test']);$owner=$actor('donor');$reviewer=$actor('seeker');$outsider=$actor('donor2');$admin=$actor('admin');$hospital=$actor('hospital');
    foreach(['Card QA University','Other Card QA University']as $title)bb_exec($pdo,"INSERT INTO institutions(name,reference,created_by) VALUES(?,'Fictional QA reference',?)",[$title,$admin['id']]);
    $a=(int)bb_one($pdo,"SELECT id FROM institutions WHERE name='Card QA University'")['id'];$b=(int)bb_one($pdo,"SELECT id FROM institutions WHERE name='Other Card QA University'")['id'];
    institution_join($pdo,$owner,$a,'FICTIONAL-CARD-1');$mid=(int)$pdo->lastInsertId();
    $mid=(int)bb_one($pdo,'SELECT id FROM institution_memberships WHERE user_id=? AND institution_id=?',[$owner['id'],$a])['id'];
    bb_exec($pdo,"INSERT INTO institution_memberships(institution_id,user_id,member_role,status) VALUES(?,?,'Administrator','Approved')",[$a,$reviewer['id']]);
    bb_exec($pdo,"INSERT INTO institution_memberships(institution_id,user_id,member_role,status) VALUES(?,?,'Administrator','Approved')",[$b,$outsider['id']]);
    $png=base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aKAAAAABJRU5ErkJggg==');
    save_student_card($pdo,$mid,['data'=>$png]);
    card_check(bb_one($pdo,'SELECT file_data FROM institution_student_cards WHERE membership_id=?',[$mid])['file_data']===$png,'Private card bytes stored intact');
    card_check(student_card_metadata($pdo,$owner,$mid)!==null,'Owner can read own card');
    card_check(student_card_metadata($pdo,$reviewer,$mid)!==null,'Assigned university admin can read card');
    card_check(student_card_metadata($pdo,$admin,$mid)!==null,'Main admin can read card');
    card_check(student_card_metadata($pdo,$outsider,$mid)===null,'Other university admin cannot read card');
    card_check(student_card_metadata($pdo,$hospital,$mid)===null,'Hospital staff cannot read student card');
    $inactive=$reviewer;$inactive['account_status']='Blocked';card_check(student_card_metadata($pdo,$inactive,$mid)===null,'Inactive reviewer cannot read card');
    bb_exec($pdo,"UPDATE institutions SET status='Suspended' WHERE id=?",[$a]);card_check(student_card_metadata($pdo,$reviewer,$mid)===null,'Suspended university reviewer denied');bb_exec($pdo,"UPDATE institutions SET status='Active' WHERE id=?",[$a]);
    card_check(card_denied(fn()=>save_student_card($pdo,$mid,['data'=>'<script>fake card</script>'])),'Spoofed image content rejected');
    card_check(card_denied(fn()=>save_student_card($pdo,$mid,['data'=>str_repeat('x',2*1024*1024+1)])),'Oversized card rejected');
    card_check(card_denied(fn()=>save_student_card($pdo,$mid,['data'=>''])),'Empty card rejected');
    $socket=stream_socket_server('tcp://127.0.0.1:0',$errno,$error);if(!$socket)throw new RuntimeException('QA port unavailable');$address=stream_socket_get_name($socket,false);fclose($socket);$base='http://'.$address;
    $log=tmpfile();$process=proc_open([PHP_BINARY,'-d','session.save_path=/tmp','-S',$address,'-t',dirname(__DIR__)],[0=>['pipe','r'],1=>$log,2=>$log],$pipes,dirname(__DIR__));if(!is_resource($process))throw new RuntimeException('QA HTTP server unavailable');fclose($pipes[0]);
    for($i=0;$i<40;$i++){[$host,$port]=explode(':',$address);$ready=@fsockopen($host,(int)$port,$errno,$error,.1);if($ready){fclose($ready);break;}usleep(50000);}
    $cookies=[];$response=card_http($base.'/register.php?portal=university',$cookies);card_check($response['status']===200&&str_contains($response['body'],'name="student_card"'),'HTTP form exposes required ID card upload');
    preg_match('/name="csrf_token" value="([^"]+)"/',$response['body'],$token);
    $fields=['csrf_token'=>$token[1],'portal'=>'university','institution_id'=>(string)$a,'student_id'=>'FICTIONAL-HTTP-1','student_card_consent'=>'1','full_name'=>'Fictional QA Student','email'=>'card-registration@bloodbridge.test','phone'=>'01922345678','division'=>'Dhaka','district'=>'Dhaka','upazila'=>'Badda','password'=>'QA!Student123','password_confirmation'=>'QA!Student123'];
    foreach([['missing upload',null,[]],['missing consent',$png,['student_card_consent'=>'']],['spoofed file','fake png',[]],['missing student ID',$png,['student_id'=>'']]]as [$label,$file,$changes]){
        [$body,$headers]=card_multipart(array_replace($fields,$changes),$file);$response=card_http($base.'/register.php?portal=university',$cookies,'POST',$body,$headers);
        card_check($response['status']===200&&str_contains($response['body'],'Please fix:'),'HTTP rejects '.$label);
        card_check((int)bb_one($pdo,'SELECT COUNT(*) AS n FROM users WHERE email=?',[$fields['email']])['n']===0,'No partial account after '.$label);
    }
    // A storage failure after INSERT users must roll back the whole registration.
    $pdo->exec('RENAME TABLE institution_student_cards TO institution_student_cards_qa_hold');
    try{
        [$body,$headers]=card_multipart($fields,$png);$response=card_http($base.'/register.php?portal=university',$cookies,'POST',$body,$headers);
        card_check($response['status']===200&&str_contains($response['body'],'Account could not be saved'),'Storage failure is reported without completing registration');
        card_check((int)bb_one($pdo,'SELECT COUNT(*) AS n FROM users WHERE email=?',[$fields['email']])['n']===0,'Storage failure rolls back user and membership');
    }finally{$pdo->exec('RENAME TABLE institution_student_cards_qa_hold TO institution_student_cards');}
    [$body,$headers]=card_multipart($fields,$png);$response=card_http($base.'/register.php?portal=university',$cookies,'POST',$body,$headers);
    card_check($response['status']===302,'Valid multipart university registration reaches demo OTP');
    $registered=bb_one($pdo,'SELECT * FROM users WHERE email=?',[$fields['email']]);$membership=bb_one($pdo,'SELECT * FROM institution_memberships WHERE user_id=?',[$registered['id']]);
    card_check($registered['account_status']==='Pending'&&$membership['status']==='Pending','Card upload does not bypass contact or university approval');
    card_check(bb_one($pdo,'SELECT file_data FROM institution_student_cards WHERE membership_id=?',[$membership['id']])['file_data']===$png,'HTTP upload persists with its membership');
    foreach([[$owner,'donor123',200],[$reviewer,'seeker123',200],[$outsider,'donor123',404],[$admin,'admin123',200],[$hospital,'hospital123',404]]as [$person,$password,$expected]){
        $jar=[];$session=card_http($base.'/api/v1/index.php?action=session',$jar);$csrf=json_decode($session['body'],true)['csrf_token'];
        $login=card_http($base.'/api/v1/index.php?action=login',$jar,'POST',json_encode(['email'=>$person['email'],'password'=>$password,'portal'=>$person['role']==='hospital'?'hospital':'personal']),['Content-Type: application/json','X-CSRF-Token: '.$csrf]);
        card_check($login['status']===200,'HTTP demo login '.$person['role']);
        $response=card_http($base.'/student_card.php?membership_id='.$mid,$jar);
        card_check($response['status']===$expected,'HTTP card access scope '.$person['email']);
        if($expected===200){card_check($response['body']===$png,'HTTP authorized download preserves bytes');card_check((bool)array_filter($response['headers'],fn($h)=>stripos($h,'Cache-Control: private, no-store')===0),'HTTP card response is never publicly cached');}
    }
    $jar=[];$root=card_http($base.'/',$jar);card_check($root['status']===302&&(bool)array_filter($root['headers'],fn($h)=>stripos($h,'Location: design/v2/index.html?live=1')===0),'Root opens the common public homepage');
    $session=card_http($base.'/api/v1/index.php?action=session',$jar);$csrf=json_decode($session['body'],true)['csrf_token'];
    $pendingLogin=card_http($base.'/api/v1/index.php?action=login',$jar,'POST',json_encode(['email'=>$owner['email'],'password'=>'donor123','portal'=>'university']),['Content-Type: application/json','X-CSRF-Token: '.$csrf]);
    card_check($pendingLogin['status']===403&&json_decode($pendingLogin['body'],true)['code']==='university_membership_pending','Pending university login retains approval gate with actionable code');
    $session=card_http($base.'/api/v1/index.php?action=session',$jar);$csrf=json_decode($session['body'],true)['csrf_token'];
    $personalLogin=card_http($base.'/api/v1/index.php?action=login',$jar,'POST',json_encode(['email'=>$owner['email'],'password'=>'donor123','portal'=>'personal']),['Content-Type: application/json','X-CSRF-Token: '.$csrf]);
    card_check($personalLogin['status']===200,'Pending member may sign into existing personal account');
    $aff=card_http($base.'/api/v1/index.php?action=affiliations',$jar);$affData=json_decode($aff['body'],true)['data'];
    card_check(count($affData)===1&&$affData[0]['student_reference']==='FICTIONAL-CARD-1'&&$affData[0]['status']==='Pending','Owner sees only own reference and pending membership');
    card_check(!str_contains($aff['body'],'file_data')&&!str_contains($aff['body'],'FICTIONAL-HTTP-1'),'Affiliations omit card bytes and other student references');
    $denied=card_http($base.'/api/v1/index.php?action=institution_members&institution_id='.$a,$jar);card_check($denied['status']===403,'Personal status login does not grant review queue access');
    $jar=[];$session=card_http($base.'/api/v1/index.php?action=session',$jar);$csrf=json_decode($session['body'],true)['csrf_token'];
    $reviewLogin=card_http($base.'/api/v1/index.php?action=login',$jar,'POST',json_encode(['email'=>$reviewer['email'],'password'=>'seeker123','portal'=>'university']),['Content-Type: application/json','X-CSRF-Token: '.$csrf]);
    card_check($reviewLogin['status']===200,'Approved assigned reviewer uses University portal');
    $queue=card_http($base.'/api/v1/index.php?action=institution_members&institution_id='.$a.'&status=Pending&page=1',$jar);$queueData=json_decode($queue['body'],true);
    card_check($queue['status']===200&&$queueData['page']===1&&$queueData['counts']['Pending']===2&&count($queueData['data'])===2,'HTTP queue returns exact scoped status counts and page');
    $badPage=card_http($base.'/api/v1/index.php?action=institution_members&institution_id='.$a.'&page=0',$jar);card_check($badPage['status']===422,'HTTP queue rejects invalid page');
    $badScope=card_http($base.'/api/v1/index.php?action=institution_members&institution_id='.$a.'&status=unknown',$jar);card_check($badScope['status']===422,'HTTP queue rejects invalid status');
    $root=card_http($base.'/',$jar);card_check($root['status']===302&&(bool)array_filter($root['headers'],fn($h)=>stripos($h,'Location: design/v2/index.html?live=1')===0),'Signed-in root uses the same public homepage');
    $jar=[];$guest=card_http($base.'/student_card.php?membership_id='.$mid,$jar);card_check($guest['status']===302,'Anonymous card access requires sign in');
    echo $checks.' student-card checks passed.'.PHP_EOL;
}catch(Throwable $e){fwrite(STDERR,$e->getMessage().PHP_EOL);$failed=true;}
finally{if(is_resource($process)){proc_terminate($process);proc_close($process);}if(is_resource($log))fclose($log);if($created)$server->exec('DROP DATABASE `'.$name.'`');}
exit($failed?1:0);
