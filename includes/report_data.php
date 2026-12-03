<?php
declare(strict_types=1);
function report_rows(PDO $pdo,array $actor,string $kind,string $from,string $to,int $limit=200):array {
    if($actor['role']!=='admin')throw new DomainException('Central administrator access required.');
    if(!in_array($kind,['Requests','Donations','Stock','Clubs','Audit'],true))throw new DomainException('Invalid report type.');
    if(!valid_past_date($from)||!valid_past_date($to)||$from>$to)throw new DomainException('Choose valid past dates with From before To.');
    if(!in_array($limit,[200,5000],true))throw new DomainException('Invalid report limit.');
$params=[$from.' 00:00:00',$to.' 23:59:59'];
$sql=match($kind) {
 'Requests'=>'SELECT id,blood_group,units,source_type,status,outcome,accepted_by,donor_confirmed_at,donor_reported_at,prescription_status,created_at FROM blood_requests WHERE created_at BETWEEN ? AND ? ORDER BY id DESC',
 'Donations'=>'SELECT id,donor_id,hospital_id,request_id,direct_donation_id,blood_group,units,donation_date FROM donation_history WHERE donation_date BETWEEN DATE(?) AND DATE(?) ORDER BY id DESC',
 'Audit'=>'SELECT a.id,a.created_at,a.user_id,a.action,a.entity_type,a.entity_id,a.details FROM audit_logs a WHERE a.created_at BETWEEN ? AND ? ORDER BY a.id DESC',
 'Stock'=>'SELECT h.name,bi.blood_group,bi.units,bi.reserved_units,bi.units-bi.reserved_units AS available,bi.low_stock_threshold FROM blood_inventory bi JOIN hospitals h ON h.id=bi.hospital_id ORDER BY h.name,bi.blood_group',
 'Clubs'=>"SELECT c.id,c.name,c.university,c.status,(SELECT COUNT(*) FROM club_members m WHERE m.club_id=c.id AND m.status='Approved') AS approved_members,(SELECT COUNT(*) FROM direct_donations d WHERE d.club_id=c.id AND d.status='Completed') AS confirmed_donations FROM clubs c ORDER BY c.id",
};
if(in_array($kind,['Stock','Clubs'],true)) $params=[];
    return bb_all($pdo,$sql.' LIMIT '.$limit,$params);
}
