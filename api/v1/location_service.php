<?php
declare(strict_types=1);
require_once __DIR__.'/../../includes/geo.php';
function update_map_location(PDO $pdo,array $actor,array $input):void {
    if(!personal_account($actor))throw new DomainException('Personal account required.');
    if(!is_bool($input['consent']??null))throw new DomainException('Choose whether to share your area.');
    $point=null;
    if($input['consent']){
        $point=bangladesh_point($input['latitude']??null,$input['longitude']??null);
        if(!$point)throw new DomainException('Enter the coordinates of a nearby public landmark.');
    }
    bb_transaction($pdo,function()use($pdo,$actor,$input,$point):void{
        if(!bb_one($pdo,'SELECT id FROM users WHERE id=? FOR UPDATE',[$actor['id']]))throw new DomainException('Account unavailable.');
        bb_exec($pdo,'UPDATE users SET latitude=?,longitude=?,location_consent=?,location_updated_at=? WHERE id=?',[$point?round($point[0],2):null,$point?round($point[1],2):null,(int)$input['consent'],$point?date('Y-m-d H:i:s'):null,$actor['id']]);
        audit_log($pdo,(int)$actor['id'],$point?'Share approximate map area':'Revoke map area sharing','User',(int)$actor['id']);
    });
}
