<?php
declare(strict_types=1);
require_once __DIR__.'/../includes/donor_map.php';
$now=time();$row=['id'=>7,'blood_group'=>'A+','location'=>'Dhaka','latitude'=>23.78912,'longitude'=>90.41234,'location_consent'=>1,'location_updated_at'=>date('c',$now-60)];
function map_check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException('FAIL: '.$label);echo 'PASS: '.$label.PHP_EOL;}
$point=donor_map_point($row,$now);
map_check($point['latitude']===23.79&&$point['longitude']===90.41,'Coordinates rounded');
map_check(!array_intersect(['full_name','phone','email','location_updated_at'],array_keys($point)),'Private fields excluded');
foreach([
 ['location_consent'=>0],['location_updated_at'=>date('c',$now-31*86400)],['location_updated_at'=>date('c',$now+86400)],['location_updated_at'=>'invalid'],['latitude'=>null],['longitude'=>'invalid'],['latitude'=>0],['longitude'=>100]
] as $i=>$change)map_check(donor_map_point(array_replace($row,$change),$now)===null,'Invalid or unconsented location rejected '.($i+1));
