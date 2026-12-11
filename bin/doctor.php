<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once __DIR__.'/../config/database.php';
$failed=false;
function diagnostic(bool $ok,string $message):void{global $failed;echo ($ok?'OK   ':'FAIL ').$message.PHP_EOL;if(!$ok)$failed=true;}
diagnostic(version_compare(PHP_VERSION,'8.0.0','>='),'PHP 8 or newer');
diagnostic(extension_loaded('pdo_mysql'),'PDO MySQL driver');
try{
    $pdo=db();diagnostic(true,'Database connected');
    $tables=$pdo->query('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN);
    $base=['users','hospitals','blood_requests','hospital_staff_applications'];
    $missing=array_diff($base,$tables);
    diagnostic(!$missing,$missing?'Base tables missing: '.implode(', ',$missing):'Base installation available');
    if($missing)echo "Run setup.php only for an uninstalled database. Existing records must be preserved.\n";
    $missing=array_diff(['institutions','institution_memberships','institution_student_cards','directory_preferences','institution_clubs'],$tables);
    diagnostic(!$missing,$missing?'Institution migration required':'Institution tables available');
    if($missing)echo "Run: php bin/migrate_institutions.php\n";
    $chatMissing=array_diff(['chat_threads','chat_messages','chat_rooms','chat_moderation','chat_reports'],$tables);
    diagnostic(!$chatMissing,$chatMissing?'Chat migration required':'Chat tables available');
    if($chatMissing)echo "Run: php bin/migrate_chat.php\n";
    if(in_array('directory_preferences',$tables,true)){
        $columns=$pdo->query('SHOW COLUMNS FROM directory_preferences')->fetchAll(PDO::FETCH_COLUMN);
        $missing=array_diff(['contact_public','whatsapp_enabled'],$columns);
        diagnostic(!$missing,$missing?'Contact preference migration required':'Contact consent fields available');
        if($missing)echo "Run: php bin/migrate_institutions.php\n";
    }
}catch(PDOException $e){
    $code=(int)($e->errorInfo[1]??0);
    diagnostic(false,match($code){1045=>'Database credentials rejected. Check config/database.local.php.',1049=>'Configured database is missing. Check the database name before setup.',2002,2003=>'Database server is unreachable. Start MySQL and check its configured host/port.',default=>'Database check failed. Check the local database configuration and MySQL logs.'});
}
echo "This command does not modify accounts, records or configuration.\n";
exit($failed?1:0);
