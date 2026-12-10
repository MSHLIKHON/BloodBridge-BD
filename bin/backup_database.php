<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require_once __DIR__.'/../config/database.php';
$options=getopt('',['output:']);$output=$options['output']??'';$credentials=null;$process=null;$stream=null;$errorFile=null;$created=false;$success=false;$previousMask=umask(0077);
try{
 if(!is_string($output)||!str_starts_with($output,'/')||!str_ends_with($output,'.sql.gz'))throw new RuntimeException('Use --output=/absolute/private/folder/backup.sql.gz');
 $parent=realpath(dirname($output));$root=realpath(__DIR__.'/..');
 if(!$parent||!is_writable($parent))throw new RuntimeException('Create a writable private backup folder first.');
 if($parent===$root||str_starts_with($parent,$root.DIRECTORY_SEPARATOR))throw new RuntimeException('Store backups outside the project/web directory.');
 $output=$parent.DIRECTORY_SEPARATOR.basename($output);
 if(file_exists($output)||is_link($output))throw new RuntimeException('Refusing to overwrite an existing backup.');
 $binary=is_executable('/Applications/XAMPP/xamppfiles/bin/mysqldump')?'/Applications/XAMPP/xamppfiles/bin/mysqldump':'mysqldump';
 $credentials=tempnam(sys_get_temp_dir(),'bb-db-');$errorFile=tmpfile();
 if(!$credentials||!$errorFile)throw new RuntimeException('Cannot create private temporary files.');
 chmod($credentials,0600);
 $quote=fn(string $v):string=>'"'.strtr($v,["\\"=>"\\\\","\""=>"\\\"","\n"=>"\\n","\r"=>"\\r","\t"=>"\\t"]).'"';
 if(file_put_contents($credentials,"[client]\nhost=".$quote(DB_HOST)."\nport=".$quote(DB_PORT)."\nuser=".$quote(DB_USER)."\npassword=".$quote(DB_PASS)."\n")===false)throw new RuntimeException('Cannot prepare database connection.');
 $stream=fopen($output,'xb');if(!$stream)throw new RuntimeException('Cannot create backup file.');$created=true;
 $process=proc_open([$binary,'--defaults-extra-file='.$credentials,'--single-transaction','--quick','--hex-blob','--skip-lock-tables','--no-tablespaces',DB_NAME],[0=>['pipe','r'],1=>['pipe','w'],2=>$errorFile],$pipes);
 if(!is_resource($process))throw new RuntimeException('Cannot start mysqldump.');fclose($pipes[0]);
 $compress=deflate_init(ZLIB_ENCODING_GZIP);if($compress===false)throw new RuntimeException('Compression is unavailable.');
 while(!feof($pipes[1])){
  $chunk=fread($pipes[1],65536);if($chunk===false)throw new RuntimeException('Cannot read database backup.');
  $compressed=deflate_add($compress,$chunk,ZLIB_NO_FLUSH);if($compressed===false)throw new RuntimeException('Compression failed.');
  if($compressed!==''&&fwrite($stream,$compressed)!==strlen($compressed))throw new RuntimeException('Backup disk write failed.');
 }
 fclose($pipes[1]);$exit=proc_close($process);$process=null;
 if($exit!==0)throw new RuntimeException('Database dump failed. Check the connection and database dump permissions. No credentials are printed.');
 $last=deflate_add($compress,'',ZLIB_FINISH);if($last===false||fwrite($stream,$last)!==strlen($last))throw new RuntimeException('Cannot finish compressed backup.');
 fclose($stream);$stream=null;$success=true;
 echo json_encode(['file'=>$output,'sha256'=>hash_file('sha256',$output),'bytes'=>filesize($output),'includes'=>'Application tables and private document BLOBs','encrypted'=>false],JSON_PRETTY_PRINT|JSON_UNESCAPED_SLASHES).PHP_EOL;
}catch(Throwable $error){fwrite(STDERR,$error instanceof RuntimeException?$error->getMessage().PHP_EOL:"Backup failed.\n");}
finally{
 if(is_resource($process)){proc_terminate($process);proc_close($process);}
 if(is_resource($stream))fclose($stream);
 if($credentials&&is_file($credentials))unlink($credentials);
 if(is_resource($errorFile))fclose($errorFile);
 if(!$success&&$created&&is_file($output))unlink($output);
 umask($previousMask);
}

exit($success?0:1);
