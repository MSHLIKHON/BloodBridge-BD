<?php
declare(strict_types=1);
require_once __DIR__.'/workflow.php';require_once __DIR__.'/../includes/report_data.php';
set_exception_handler(function(Throwable $e):void{fwrite(STDERR,$e->getMessage().PHP_EOL);exit(1);});
$pdo=null;bloodbridge_workflow_simulation($pdo);
$pdo->exec("ALTER TABLE blood_requests ADD COLUMN donor_confirmed_at TEXT;ALTER TABLE blood_requests ADD COLUMN donor_reported_at TEXT;ALTER TABLE blood_requests ADD COLUMN created_at TEXT;ALTER TABLE audit_logs ADD COLUMN created_at TEXT;ALTER TABLE blood_inventory ADD COLUMN low_stock_threshold INTEGER DEFAULT 3;");
function report_check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException('FAIL: '.$label);echo 'PASS: '.$label.PHP_EOL;}
function report_denied(callable $f):bool{try{$f();return false;}catch(DomainException $e){return true;}}
$admin=['role'=>'admin'];$date=date('Y-m-d');
report_check(report_denied(fn()=>report_rows($pdo,['role'=>'hospital'],'Stock',$date,$date)),'Hospital denied central reports');
report_check(report_denied(fn()=>report_rows($pdo,$admin,'Secrets',$date,$date)),'Unknown report rejected');
report_check(report_denied(fn()=>report_rows($pdo,$admin,'Requests','2026-02-30',$date)),'Impossible date rejected');
report_check(report_denied(fn()=>report_rows($pdo,$admin,'Requests','2099-01-01','2099-01-02')),'Future dates rejected');
report_check(report_denied(fn()=>report_rows($pdo,$admin,'Requests',$date,'2000-01-01')),'Reversed dates rejected');
report_check(report_denied(fn()=>report_rows($pdo,$admin,'Requests',$date,$date,999999)),'Unbounded result limit rejected');
bb_exec($pdo,"INSERT INTO blood_requests(id,blood_group,created_at) VALUES(900,'A+',?)",[$date.' 12:00:00']);
bb_exec($pdo,"INSERT INTO blood_requests(id,blood_group,created_at) VALUES(901,'B+','2000-01-01 12:00:00')");
$rows=report_rows($pdo,$admin,'Requests',$date,$date);
report_check(count($rows)===1&&(int)$rows[0]['id']===900,'Date filter excludes other periods');
foreach(['Requests','Donations','Stock','Clubs','Audit'] as $kind){$rows=report_rows($pdo,$admin,$kind,$date,$date);report_check(is_array($rows),$kind.' query executes');}
$rows=report_rows($pdo,$admin,'Requests',$date,$date);
report_check(!array_intersect(['phone','email','prescription','file_data'],array_keys($rows[0])),'Private patient content excluded');
