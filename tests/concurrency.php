<?php
declare(strict_types=1);
// Real competing connections; only random disposable QA databases are used.
if(PHP_SAPI!=='cli') exit('CLI only');
$worker=($argv[1]??'')==='worker';
$name=$worker?($argv[2]??''):'bb_qa_'.bin2hex(random_bytes(6));
if(!preg_match('/^bb_qa_[a-f0-9]{12}$/',$name)) exit(1);
putenv('BLOODBRIDGE_DB_NAME='.$name);
require_once __DIR__.'/../includes/auth.php';
require_once __DIR__.'/../includes/matching.php';
require_once __DIR__.'/../api/v1/hospital_service.php';
set_exception_handler(function(Throwable $e):void{fwrite(STDERR,$e->getMessage().PHP_EOL);exit(1);});
if($worker){
    [$mode,$actorId,$id,$candidate,$gate]=array_slice($argv,3);
    $pdo=db();$actor=bb_one($pdo,'SELECT * FROM users WHERE id=?',[(int)$actorId]);
    touch($gate.'.ready.'.$id);
    $deadline=microtime(true)+10;
    while(!file_exists($gate)){if(microtime(true)>$deadline)exit(2);usleep(10000);}
    try{
        if($mode==='stock')api_reservation_update($pdo,$actor,(int)$id,'approve');
        elseif($mode==='mixed'&&(int)$candidate===0)create_direct_donation($pdo,$actor,(int)$id,date('Y-m-d'),null);
        else request_match_action($pdo,$actor,(int)$id,'select',(int)$candidate);
        echo 'accepted';
    }catch(DomainException $e){echo 'blocked';}
    exit;
}
function race_check(bool $ok,string $message):void{if(!$ok)throw new RuntimeException('FAIL: '.$message);echo 'PASS: '.$message.PHP_EOL;}
function compete(PDO $pdo,string $name,string $mode,array $jobs,string $lock):array{
    $gate=sys_get_temp_dir().'/'.$name.'-'.bin2hex(random_bytes(4));$children=[];
    try{
        // Both operations start behind a held row lock, then contend for it.
        $pdo->beginTransaction();$pdo->query($lock)->fetch();
        foreach($jobs as [$actor,$id,$candidate]){
            $proc=proc_open([PHP_BINARY,__FILE__,'worker',$name,$mode,(string)$actor,(string)$id,(string)$candidate,$gate],[0=>['pipe','r'],1=>['pipe','w'],2=>['pipe','w']],$pipes,__DIR__);
            if(!is_resource($proc))throw new RuntimeException('Worker failed to start');
            fclose($pipes[0]);$children[]=[$proc,$pipes,$id];
        }
        $deadline=microtime(true)+10;
        foreach($children as [$proc,$pipes,$id])while(!file_exists($gate.'.ready.'.$id)){if(microtime(true)>$deadline)throw new RuntimeException('Worker readiness timeout');usleep(10000);}
        touch($gate);usleep(300000);$pdo->commit();$results=[];
        foreach($children as [$proc,$pipes,$id]){
            $output=stream_get_contents($pipes[1]);$error=stream_get_contents($pipes[2]);fclose($pipes[1]);fclose($pipes[2]);
            $status=proc_close($proc);if($status!==0)throw new RuntimeException('Worker failed: '.$error);
            $results[]=$output;
        }
        $children=[];sort($results);return $results;
    }finally{
        if($pdo->inTransaction())$pdo->rollBack();
        foreach($children as [$proc,$pipes,$id])if(is_resource($proc)){proc_terminate($proc);foreach($pipes as $pipe)if(is_resource($pipe))fclose($pipe);proc_close($proc);}
        foreach(glob($gate.'*') as $file)unlink($file);
    }
}
$created=false;$failed=false;
try{
    $server=db(true);
    if(bb_one($server,'SELECT COUNT(*) AS n FROM information_schema.SCHEMATA WHERE SCHEMA_NAME=?',[$name])['n'])throw new RuntimeException('Existing QA database');
    $server->exec('CREATE DATABASE `'.$name.'`');$created=true;
    $_SERVER['REQUEST_METHOD']='POST';$_SERVER['REMOTE_ADDR']='127.0.0.1';$_POST=['csrf_token'=>csrf_token()];
    ob_start();require __DIR__.'/../setup.php';ob_end_clean();race_check($success===true,'Disposable native concurrency installer');$pdo=db();
    $actor=fn($name)=>bb_one($pdo,'SELECT * FROM users WHERE email=?',[$name.'@bloodbridge.test']);
    $seeker=$actor('seeker');$other=$actor('donor2');$donor=$actor('donor');$staff=$actor('hospital');$hid=(int)$staff['hospital_id'];
    bb_exec($pdo,"UPDATE blood_inventory SET units=1,reserved_units=0 WHERE hospital_id=? AND blood_group='B+'",[$hid]);
    $jobs=[];
    for($i=0;$i<2;$i++){
        bb_exec($pdo,"INSERT INTO blood_reservations(seeker_id,hospital_id,blood_group,units,expires_at) VALUES(?,?,'B+',1,DATE_ADD(NOW(),INTERVAL 1 DAY))",[$seeker['id'],$hid]);
        $jobs[]=[$staff['id'],(int)$pdo->lastInsertId(),0];
    }
    $result=compete($pdo,$name,'stock',$jobs,"SELECT id FROM blood_inventory WHERE hospital_id=$hid AND blood_group='B+' FOR UPDATE");
    race_check($result===['accepted','blocked'],'Concurrent last-unit approvals allow exactly one winner');
    $stock=bb_one($pdo,"SELECT units,reserved_units FROM blood_inventory WHERE hospital_id=? AND blood_group='B+'",[$hid]);
    race_check((int)$stock['units']===1&&(int)$stock['reserved_units']===1,'Competing reservations cannot over-reserve stock');
    bb_exec($pdo,"UPDATE users SET screening_status='Eligible',is_available=1,donor_enabled=1,last_donation_date=NULL WHERE id=?",[$donor['id']]);
    $jobs=[];
    for($i=0;$i<2;$i++){
        $owner=$i===0?$seeker:$other;
        bb_exec($pdo,"INSERT INTO blood_requests(seeker_id,blood_group,location,units,prescription_status,expires_at) VALUES(?,'B+','Fictional QA area',1,'Reviewed',DATE_ADD(NOW(),INTERVAL 1 DAY))",[$owner['id']]);
        $id=(int)$pdo->lastInsertId();
        bb_exec($pdo,"INSERT INTO request_responses(request_id,responder_id,response) VALUES(?,?,'Interested')",[$id,$donor['id']]);
        $jobs[]=[$owner['id'],$id,$donor['id']];
    }
    $result=compete($pdo,$name,'donor',$jobs,'SELECT id FROM users WHERE id='.(int)$donor['id'].' FOR UPDATE');
    race_check($result===['accepted','blocked'],'Concurrent donor selections allow exactly one commitment');
    race_check((int)bb_one($pdo,"SELECT COUNT(*) AS n FROM blood_requests WHERE accepted_by=? AND status='Accepted'",[$donor['id']])['n']===1,'Competing requests cannot double-book donor');
    bb_exec($pdo,"UPDATE blood_requests SET status='Cancelled' WHERE accepted_by=? AND status='Accepted'",[$donor['id']]);
    bb_exec($pdo,"INSERT INTO blood_requests(seeker_id,blood_group,location,units,prescription_status,expires_at) VALUES(?,'B+','Fictional QA area',1,'Reviewed',DATE_ADD(NOW(),INTERVAL 1 DAY))",[$other['id']]);
    $id=(int)$pdo->lastInsertId();
    bb_exec($pdo,"INSERT INTO request_responses(request_id,responder_id,response) VALUES(?,?,'Interested')",[$id,$donor['id']]);
    $result=compete($pdo,$name,'mixed',[[$other['id'],$id,$donor['id']],[$donor['id'],$hid,0]],'SELECT id FROM users WHERE id='.(int)$donor['id'].' FOR UPDATE');
    race_check($result===['accepted','blocked'],'Direct hospital donation and request selection cannot both win');
    $requests=(int)bb_one($pdo,"SELECT COUNT(*) AS n FROM blood_requests WHERE accepted_by=? AND status='Accepted'",[$donor['id']])['n'];
    $direct=(int)bb_one($pdo,"SELECT COUNT(*) AS n FROM direct_donations WHERE donor_id=? AND status IN ('Pending','Screened')",[$donor['id']])['n'];
    race_check($requests+$direct===1,'One active commitment is enforced across both donation workflows');
}catch(Throwable $e){fwrite(STDERR,$e->getMessage().PHP_EOL);$failed=true;}
finally{if($created)$server->exec('DROP DATABASE `'.$name.'`');}
exit($failed?1:0);
