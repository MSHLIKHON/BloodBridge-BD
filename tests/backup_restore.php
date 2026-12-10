<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit(1);
$source='bb_qa_'.bin2hex(random_bytes(6));$target='bb_qa_'.bin2hex(random_bytes(6));putenv('BLOODBRIDGE_DB_NAME='.$source);
require_once __DIR__.'/../config/database.php';
$folder=sys_get_temp_dir().'/bb-backup-'.bin2hex(random_bytes(6));mkdir($folder,0700);$file=$folder.'/fixture.sql.gz';$created=[];$failed=false;
function backup_assert(bool $ok,string $label):void{if(!$ok)throw new RuntimeException($label);echo 'PASS: '.$label.PHP_EOL;}
function run_backup(string $file):array{
 $p=proc_open([PHP_BINARY,__DIR__.'/../bin/backup_database.php','--output='.$file],[1=>['pipe','w'],2=>['pipe','w']],$pipes);if(!is_resource($p))throw new RuntimeException('Cannot run backup');
 $out=stream_get_contents($pipes[1]);$err=stream_get_contents($pipes[2]);fclose($pipes[1]);fclose($pipes[2]);return [proc_close($p),$out,$err];
}
try{
 $server=db(true);
 foreach([$source,$target]as $name){$server->exec('CREATE DATABASE `'.$name.'`');$created[]=$name;}
 $server->exec('USE `'.$source.'`');
 $server->exec('CREATE TABLE backup_fixture(id INT PRIMARY KEY,body LONGBLOB) ENGINE=InnoDB');
 $binary="Fictional private document\x00\xff\n'\\";
 $q=$server->prepare('INSERT INTO backup_fixture VALUES(?,?)');$q->execute([1,$binary]);
 [$exit,$out,$err]=run_backup($file);backup_assert($exit===0&&$err==='','Backup command completes');
 $meta=json_decode($out,true,32,JSON_THROW_ON_ERROR);backup_assert(hash_file('sha256',$file)===$meta['sha256'],'Checksum matches backup');
 backup_assert((fileperms($file)&0777)===0600,'Backup file is private to its owner');
 $sql=gzdecode(file_get_contents($file));backup_assert(is_string($sql)&&str_contains($sql,'CREATE TABLE'),'Compressed SQL is readable');
 $hash=hash_file('sha256',$file);[$exit]=run_backup($file);backup_assert($exit!==0&&hash_file('sha256',$file)===$hash,'Existing backup cannot be overwritten');
 [$exit]=run_backup(__DIR__.'/unsafe-backup.sql.gz');backup_assert($exit!==0&&!file_exists(__DIR__.'/unsafe-backup.sql.gz'),'Web project backup path rejected');
 // Restore only into the random QA target created above. Dump has no CREATE/USE DATABASE.
 $server->exec('USE `'.$target.'`');$server->exec($sql);
 $restored=$server->query('SELECT body FROM backup_fixture WHERE id=1')->fetchColumn();
 backup_assert($restored===$binary,'Restored private document bytes match exactly');
 $server->exec('USE `'.$source.'`');backup_assert($server->query('SELECT body FROM backup_fixture WHERE id=1')->fetchColumn()===$binary,'Source remains unchanged');
}catch(Throwable $e){fwrite(STDERR,'Backup/restore check failed: '.$e->getMessage().PHP_EOL);$failed=true;}
finally{
 foreach($created as $name)if(preg_match('/^bb_qa_[a-f0-9]{12}$/',$name))$server->exec('DROP DATABASE `'.$name.'`');
 if(is_file($file))unlink($file);rmdir($folder);
}
exit($failed?1:0);
