<?php
declare(strict_types=1);
require_once __DIR__.'/../../includes/donations.php';
require_once __DIR__.'/../../includes/maintenance.php';

function api_reservation_update(PDO $pdo,array $actor,int $id,string $operation,string $code=''):void {
    if(!in_array($operation,['approve','reject','collect','cancel'],true))throw new DomainException('Invalid reservation action.');
    if($actor['role']==='admin')throw new DomainException('Administrators monitor reservations; hospital staff process them.');
    bb_transaction($pdo,function()use($pdo,$actor,$id,$operation,$code):void{
        $r=bb_one($pdo,'SELECT * FROM blood_reservations WHERE id=? FOR UPDATE',[$id]);
        if(!$r)throw new DomainException('Reservation unavailable.');
        $staff=$actor['role']==='hospital'&&(int)$actor['hospital_id']===(int)$r['hospital_id'];
        $owner=personal_account($actor)&&(int)$actor['id']===(int)$r['seeker_id'];
        if(!$staff && !($operation==='cancel'&&$owner))throw new DomainException('This reservation is not assigned to your account.');
        if($operation!=='cancel'){ensure_not_expired($r);require_verified_hospital($pdo,(int)$r['hospital_id']);}
        $stock=bb_one($pdo,'SELECT * FROM blood_inventory WHERE hospital_id=? AND blood_group=? FOR UPDATE',[$r['hospital_id'],$r['blood_group']]);
        if(!$stock)throw new DomainException('Stock record unavailable.');
        $units=(int)$r['units'];
        if($operation==='approve'){
            if($r['status']!=='Pending'||(int)$stock['units']-(int)$stock['reserved_units']<$units)throw new DomainException('A pending reservation and sufficient available stock are required.');
            $collection='BB-'.random_int(100000,999999);
            bb_exec($pdo,'UPDATE blood_inventory SET reserved_units=reserved_units+? WHERE id=?',[$units,$stock['id']]);
            bb_exec($pdo,"UPDATE blood_reservations SET status='Approved',collection_code=?,reviewed_by=?,reviewed_at=NOW() WHERE id=?",[$collection,$actor['id'],$id]);
            create_notification($pdo,(int)$r['seeker_id'],'Reservation approved','Collection code: '.$collection,'reservations.php','Reservation');
        }elseif($operation==='reject'){
            if($r['status']!=='Pending')throw new DomainException('Only pending reservations may be rejected.');
            bb_exec($pdo,"UPDATE blood_reservations SET status='Rejected',reviewed_by=?,reviewed_at=NOW() WHERE id=?",[$actor['id'],$id]);
        }elseif($operation==='collect'){
            if($r['status']!=='Approved'||empty($r['collection_code'])||!hash_equals($r['collection_code'],trim($code)))throw new DomainException('An approved reservation and the seeker’s correct collection code are required.');
            if((int)$stock['units']<$units||(int)$stock['reserved_units']<$units)throw new DomainException('Reserved stock is inconsistent.');
            bb_exec($pdo,'UPDATE blood_inventory SET units=units-?,reserved_units=reserved_units-? WHERE id=?',[$units,$units,$stock['id']]);
            bb_exec($pdo,"UPDATE blood_reservations SET status='Collected',reviewed_by=?,reviewed_at=NOW() WHERE id=?",[$actor['id'],$id]);
            bb_exec($pdo,"INSERT INTO inventory_transactions(hospital_id,inventory_id,staff_user_id,reservation_id,transaction_type,unit_change,balance_after,note) VALUES(?,?,?,?,'Reservation Collected',?,?,?)",[$r['hospital_id'],$stock['id'],$actor['id'],$id,-$units,(int)$stock['units']-$units,'Reservation #'.$id]);
        }else{
            if(!in_array($r['status'],['Pending','Approved'],true))throw new DomainException('Reservation is already closed.');
            if($r['status']==='Approved'){
                if((int)$stock['reserved_units']<$units)throw new DomainException('Reserved stock is inconsistent.');
                bb_exec($pdo,'UPDATE blood_inventory SET reserved_units=reserved_units-? WHERE id=?',[$units,$stock['id']]);
            }
            bb_exec($pdo,"UPDATE blood_reservations SET status='Cancelled',reviewed_by=?,reviewed_at=NOW() WHERE id=?",[$actor['id'],$id]);
        }
        if($operation!=='approve')create_notification($pdo,(int)$r['seeker_id'],'Reservation updated','Reservation #'.$id.': '.$operation.'.','reservations.php','Reservation');
        audit_log($pdo,(int)$actor['id'],'Reservation '.$operation,'BloodReservation',$id);
    });
}

function hospital_route(string $action,array $actor,array $input):void {
    $pdo=db();
    maintenance_tick($pdo);
    if(in_array($action,['stock_update','stock_thresholds'],true)){
        if($actor['role']!=='hospital')respond(['error'=>'Only verified hospital staff may change stock.'],403);
        $hid=(int)$actor['hospital_id'];
        if($action==='stock_thresholds'){
            $values=[];foreach(valid_blood_groups()as $g){$n=filter_var($input['thresholds'][$g]??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>0,'max_range'=>1000]]);if($n===false||$n===null)throw new DomainException('Each minimum must be 0–1000.');$values[$g]=$n;}
            bb_transaction($pdo,function()use($pdo,$actor,$hid,$values):void{require_verified_hospital($pdo,$hid);foreach($values as $g=>$n)bb_exec($pdo,'INSERT INTO blood_inventory(hospital_id,blood_group,units,reserved_units,low_stock_threshold) VALUES(?,?,0,0,?) ON DUPLICATE KEY UPDATE low_stock_threshold=VALUES(low_stock_threshold)',[$hid,$g,$n]);audit_log($pdo,(int)$actor['id'],'Update stock thresholds','Hospital',$hid,json_encode($values));});respond(['success'=>true]);
        }
        $g=$input['blood_group']??'';$type=$input['type']??'';$op=$input['operation']??'';$note=$input['note']??'';$units=filter_var($input['units']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>100]]);
        if(!in_array($g,valid_blood_groups(),true)||!in_array($type,['Donation Received','Patient Supplied','Expired','Correction'],true)||!in_array($op,['Add','Remove'],true)||!$units||!is_string($note)||trim($note)===''||strlen($note)>300)throw new DomainException('Valid stock details and reference required.');
        if(($type==='Donation Received'&&$op!=='Add')||(in_array($type,['Patient Supplied','Expired'],true)&&$op!=='Remove'))throw new DomainException('Stock operation does not match transaction type.');
        bb_transaction($pdo,function()use($pdo,$actor,$hid,$g,$type,$op,$note,$units):void{
            require_verified_hospital($pdo,$hid);
            bb_exec($pdo,'INSERT INTO blood_inventory(hospital_id,blood_group,units,reserved_units) VALUES(?,?,0,0) ON DUPLICATE KEY UPDATE hospital_id=VALUES(hospital_id)',[$hid,$g]);
            $s=bb_one($pdo,'SELECT * FROM blood_inventory WHERE hospital_id=? AND blood_group=? FOR UPDATE',[$hid,$g]);$change=$op==='Add'?$units:-$units;$balance=(int)$s['units']+$change;
            if($balance<(int)$s['reserved_units'])throw new DomainException('Cannot reduce stock below reserved units.');
            bb_exec($pdo,'UPDATE blood_inventory SET units=? WHERE id=?',[$balance,$s['id']]);
            bb_exec($pdo,'INSERT INTO inventory_transactions(hospital_id,inventory_id,staff_user_id,transaction_type,unit_change,balance_after,note) VALUES(?,?,?,?,?,?,?)',[$hid,$s['id'],$actor['id'],$type,$change,$balance,$note]);
            audit_log($pdo,(int)$actor['id'],'Update inventory','BloodInventory',(int)$s['id'],$g.' '.$change);
        });respond(['success'=>true]);
    }
    if($action==='reservation_update'){
        $id=filter_var($input['id']??0,FILTER_VALIDATE_INT);$op=$input['operation']??'';$code=$input['collection_code']??'';
        if(!$id||!is_string($op)||!is_string($code))throw new DomainException('Valid reservation action required.');
        api_reservation_update($pdo,$actor,$id,$op,$code);respond(['success'=>true]);
    }
    if($action==='donation_update'){
        $id=filter_var($input['id']??0,FILTER_VALIDATE_INT);$op=$input['operation']??'';$note=$input['note']??'';
        if(!$id||!is_string($op)||!is_string($note)||!is_bool($input['clinical_confirmed']??null))throw new DomainException('Valid donation details and confirmation required.');
        if($actor['role']!=='hospital')throw new DomainException('Hospital staff access required.');
        transition_direct_donation($pdo,$actor,$id,$op,trim($note),$input['clinical_confirmed']);respond(['success'=>true]);
    }
    if($action==='reservations'){
        if($actor['role']==='hospital'){$scope='r.hospital_id=?';$args=[$actor['hospital_id']];}
        elseif(personal_account($actor)){$scope='r.seeker_id=?';$args=[$actor['id']];}
        elseif($actor['role']==='admin'){$scope='1=1';$args=[];}else throw new DomainException('Access denied.');
        $rows=bb_all($pdo,"SELECT r.id,r.hospital_id,r.seeker_id,r.blood_group,r.units,r.status,r.expires_at,r.collection_code,h.name AS hospital_name FROM blood_reservations r JOIN hospitals h ON h.id=r.hospital_id WHERE $scope ORDER BY r.id DESC LIMIT 100",$args);
        foreach($rows as &$r){if((int)$r['seeker_id']!==(int)$actor['id'])unset($r['collection_code']);unset($r['seeker_id']);}unset($r);
        respond(['data'=>$rows]);
    }
    if(!in_array($actor['role'],['hospital','admin'],true))respond(['error'=>'Hospital staff access required.'],403);
    $hospital=$actor['role']==='hospital'?(int)$actor['hospital_id']:(int)($_GET['hospital_id']??0);
    if(!$hospital)throw new DomainException('Select a hospital.');
    require_verified_hospital($pdo,$hospital);
    if($action==='donations')respond(['data'=>bb_all($pdo,'SELECT d.id,d.donor_id,d.blood_group,d.appointment_date,d.status,d.screened_at,u.full_name AS donor_name FROM direct_donations d JOIN users u ON u.id=d.donor_id WHERE d.hospital_id=? ORDER BY d.id DESC LIMIT 100',[$hospital])]);
    $stock=bb_all($pdo,'SELECT blood_group,units,reserved_units,low_stock_threshold FROM blood_inventory WHERE hospital_id=? ORDER BY blood_group',[$hospital]);
    $hospitalData=bb_one($pdo,'SELECT id,name,location FROM hospitals WHERE id=?',[$hospital]);
    if($action==='stock')respond(['hospital'=>$hospitalData,'data'=>$stock]);
    respond(['hospital'=>$hospitalData,'stock'=>$stock,'pending_donations'=>(int)bb_one($pdo,"SELECT COUNT(*) AS n FROM direct_donations WHERE hospital_id=? AND status IN ('Pending','Screened')",[$hospital])['n'],'pending_reservations'=>(int)bb_one($pdo,"SELECT COUNT(*) AS n FROM blood_reservations WHERE hospital_id=? AND status='Pending'",[$hospital])['n']]);
}
