/* 配信内容・セルフケア・報酬・作物の設定。ここを書き換えると中身が変わります。 */
'use strict';

const RES = {
  seed:{name:'種', color:'#c98a3d'}, coin:{name:'コイン', color:'#e8b220'},
  water:{name:'水', color:'#3f9be0'}, sun:{name:'太陽', color:'#f08a1d'},
  fert:{name:'肥料', color:'#8a6a3f'}, soil:{name:'土の元気', color:'#6f9e3a'}
};

/* 現実の行動 → 報酬 */
const REWARDS = {
  water:{water:2}, care:{water:3}, walk:{sun:3}, move:{sun:1, coin:10},
  veg:{fert:2}, sleep:{soil:2, water:1}, custom:{water:1, sun:1},
  lesson:{seed:4, coin:30},
  selfcare:{water:2, fert:1}
};

const DEFAULT_HABITS = [
  {id:'water', name:'水分補給', kind:'water', hint:'こまめに少しずつ'},
  {id:'care', name:'セルフケア', kind:'care', hint:'1種目だけでも'},
  {id:'walk', name:'ウォーキング', kind:'walk', hint:'階段も歩数に入ります'},
  {id:'move', name:'運動', kind:'move', hint:'5分からで十分'},
  {id:'veg', name:'野菜を食べる', kind:'veg', hint:'一皿ぶん'},
  {id:'sleep', name:'十分な睡眠・休息', kind:'sleep', hint:'休むことも立派な習慣'}
];

/* 週の目標：1日3つ以上チェックした日が5日。月の目標：同じ日が16日。 */
const GOALS = { perDay:3, weekDays:5, monthDays:16 };

const STAGES = ['種','発芽','苗','成長','開花・結実','収穫'];
/* 田んぼ。区画の番号は畑（0〜11）のあとに続ける。 */
const PADDY = {level:5, first:12, count:4};
/* 川から田んぼまでの水路。1区間掘るごとに cost を使う。全部掘ると、稲の水やりに水が要らなくなる。 */
const CANAL = {segments:5, cost:{sun:4, coin:20}};
const RICE_STAGES = ['田植え','根づき','青い稲','出穂','開花','稲刈り'];
/* 次の段階へ進むお世話の材料 */
const CARE_COST = [ {water:1}, {sun:1}, {water:1, fert:1}, {sun:1, water:1}, {fert:1, water:1} ];
const PLANT_COST = {seed:1, soil:1};

const CROPS = {
  tomato:{name:'トマト', coin:30}, carrot:{name:'ニンジン', coin:25}, broccoli:{name:'ブロッコリー', coin:30},
  potato:{name:'ジャガイモ', coin:25}, pumpkin:{name:'カボチャ', coin:45}, corn:{name:'トウモロコシ', coin:40},
  eggplant:{name:'ナス', coin:30}, cabbage:{name:'キャベツ', coin:30}, strawberry:{name:'イチゴ', coin:35},
  apple:{name:'リンゴ', coin:60}, rice:{name:'お米', coin:60}
};
/* 品種。rare は週の目標で、season はその季節だけ植えられる。追加はここに1行足す。 */
const VARIETIES = [
  {id:'gold_tomato', crop:'tomato', name:'黄金トマト', color:0xffc21f, rare:true},
  {id:'purple_carrot', crop:'carrot', name:'むらさきニンジン', color:0x7b3f9e, rare:true},
  {id:'white_strawberry', crop:'strawberry', name:'白イチゴ', color:0xfff0e6, rare:true},
  {id:'white_eggplant', crop:'eggplant', name:'白ナス', color:0xf1ecd8, rare:true},
  {id:'gold_apple', crop:'apple', name:'黄金リンゴ', color:0xf5c83b, rare:true},
  {id:'sakura_strawberry', crop:'strawberry', name:'さくらイチゴ', color:0xff7fa0, season:'spring'},
  {id:'summer_corn', crop:'corn', name:'夏の白もろこし', color:0xfbf3cf, season:'summer'},
  {id:'autumn_pumpkin', crop:'pumpkin', name:'秋の赤カボチャ', color:0xd9451f, season:'autumn'},
  {id:'snow_cabbage', crop:'cabbage', name:'雪どけキャベツ', color:0xcfeac0, season:'winter'}
];

/* 今週の配信（見本）。id を新しくすると「新着」になります。video に動画のURLを入れると「動画を見る」が出ます。 */
const DELIVERY = {
  week:'12月21日の週',
  items:[
    {id:'w52-ex', type:'おすすめエクササイズ', title:'背骨を一つずつ動かすロールダウン', body:'立った姿勢から、頭の重さで背骨を上から順に丸めます。起きるときは腰から順に積み上げます。呼吸を止めずに5回。', video:''},
    {id:'w52-know', type:'からだの知識', title:'冬に肩がこわばりやすい理由', body:'寒いと肩をすくめる姿勢が続き、首まわりが休まりにくくなります。息を吐きながら肩を下ろす動きを、1日に何度か挟んでみてください。', video:''},
    {id:'w52-mov', type:'動画', title:'朝の3分ストレッチ', body:'起きてすぐ、布団の横でできる流れです。', video:''},
    {id:'w52-news', type:'お知らせ', title:'年末年始のレッスン日程', body:'お休みの日程はここに入ります。（見本の文章です）', video:''},
    {id:'w52-event', type:'イベント', title:'新春ゆるめる会', body:'日時と申し込み方法はここに入ります。（見本の文章です）', video:''},
    {id:'w52-ch', type:'今週のチャレンジ', title:'寝る前に深呼吸を3回', body:'できた日は「十分な睡眠・休息」にチェックしてください。', video:''}
  ]
};

/* セルフケア。pose は分身の動き。 */
const SELFCARE = [
  {id:'neck', cat:'首・肩', title:'肩をまわして首をゆるめる', min:2, pose:'neck', goal:'首と肩まわりの力を抜く', steps:['楽に立ち、肩を耳の方へ持ち上げる','息を吐きながら、後ろへ大きくまわして下ろす','5回まわしたら、首をゆっくり左右に倒す'], video:''},
  {id:'spine', cat:'背骨', title:'ロールダウン', min:3, pose:'spine', goal:'背骨を一つずつ動かす', steps:['足を腰幅にして立つ','あごを引き、上から順に背骨を丸める','息を吸って止まり、吐きながら下から起きる','5回くり返す'], video:''},
  {id:'waist', cat:'腰', title:'腰まわりのゆらし', min:2, pose:'waist', goal:'腰の緊張をやわらげる', steps:['足を腰幅にして、ひざを軽くゆるめる','両手を腰に置き、骨盤で小さな円を描く','左右それぞれ8回'], video:''},
  {id:'hip', cat:'股関節', title:'片ひざ抱え', min:3, pose:'hip', goal:'股関節の動く範囲を保つ', steps:['壁の近くに立つ','片ひざを両手で抱えて胸へ近づける','3呼吸キープして反対側へ','左右3回ずつ'], video:''},
  {id:'knee', cat:'膝', title:'浅いスクワット', min:3, pose:'knee', goal:'ひざを支える太ももを使う', steps:['足を腰幅にして立つ','ひざがつま先と同じ向きになるよう、浅くしゃがむ','ゆっくり戻る。8回'], video:''},
  {id:'foot', cat:'足部・足関節', title:'かかと上げ下げ', min:2, pose:'foot', goal:'足首とふくらはぎを働かせる', steps:['椅子や壁に手を添える','かかとをゆっくり持ち上げる','ゆっくり下ろす。10回'], video:''},
  {id:'breath', cat:'呼吸', title:'肋骨を広げる呼吸', min:2, pose:'breath', goal:'呼吸を深くして落ち着く', steps:['肋骨の横に手を添える','鼻から吸い、手を外へ押すように広げる','口から細く長く吐く','5回くり返す'], video:''},
  {id:'full', cat:'全身', title:'大きく伸びて脱力', min:3, pose:'full', goal:'全身をのばして目を覚ます', steps:['両腕を横から上へ持ち上げる','指先を遠くへ伸ばし、左右にゆっくり傾ける','息を吐きながら腕を下ろす。5回'], video:''}
];

/* アバター。lv はその農園レベルで使えるようになる。 */
const WARDROBE = {
  preset:{label:'見本', opts:[]},
  gender:{label:'性別', opts:[['f','女性'],['m','男性']]},
  age:{label:'大人・子ども', opts:[['adult','大人'],['child','子ども']]},
  face:{label:'顔', opts:[['smile','にっこり'],['grin','えがお'],['laugh','大わらい'],['calm','おだやか'],['round','ぱっちり'],['wink','ウインク']]},
  hairStyle:{label:'髪型', opts:[['short','ショート'],['spiky','ツンツン'],['fluffy','ふんわり'],['curly','くるくる'],['bob','ボブ'],['bun','おだんご'],['pony','ポニーテール'],['long','ロング'],['wave','ゆるウェーブ']]},
  hairColor:{label:'髪色', color:true, opts:[[0x3a2a22,'黒茶'],[0x6b432b,'栗色'],[0x7a4a31,'ミルクブラウン'],[0xa8713d,'明るい茶'],[0x1d1b1f,'黒'],[0x9b9a9e,'グレー'],[0x8a3f36,'赤茶'],[0xc0a983,'アッシュベージュ'],[0xd57f93,'ピンク']]},
  skin:{label:'肌の色', color:true, opts:[[0xffd2a2,'1'],[0xf6cba6,'2'],[0xe2ab7e,'3'],[0xbd8259,'4'],[0x8a5a3c,'5']]},
  topStyle:{label:'服', opts:[['tee','Tシャツ'],['tank','スポーツウェア'],['jacket','ジャケット'],['hoodie','パーカー'],['knit','ニット'],['zip','ジップ上着'],['overalls','オーバーオール'],['blouse','ブラウス'],['coat','白衣'],['twist','ねじりの長袖']]},
  top:{label:'服の色', color:true, opts:[[0x9daa8c,'セージ'],[0xf4efe4,'生成り'],[0x5f8f7b,'深緑'],[0xd9735b,'れんが'],[0x39435c,'紺'],[0x2f2f34,'黒'],[0xd8a12f,'からし'],[0xc88bb0,'藤色',5]]},
  bottomStyle:{label:'ボトムス', opts:[['pants','パンツ'],['shorts','ハーフパンツ'],['leggings','レギンス'],['skirt','ロングスカート']]},
  bottom:{label:'ボトムスの色', color:true, opts:[[0x44546f,'紺'],[0x2f2f34,'黒'],[0xb9a58a,'ベージュ'],[0x6d7f54,'オリーブ'],[0x5f8058,'緑'],[0x7d5f62,'モカ'],[0x8c4a55,'ワイン',4]]},
  shoes:{label:'靴', color:true, opts:[[0x7a5138,'革'],[0xf5f2ea,'白'],[0x33363d,'黒'],[0xd6604d,'赤',2]]},
  hat:{label:'帽子', opts:[['none','なし'],['straw','麦わら帽子'],['cap','キャップ'],['backcap','うしろかぶり'],['band','ヘアバンド'],['beret','ベレー帽',4],['crown','花かんむり',6]]},
  acc:{label:'めがね・飾り', opts:[['none','なし'],['glasses','丸めがね'],['headphones','ヘッドホン'],['beard','あごひげ'],['scarf','スカーフ',2],['flower','髪かざり',3],['towel','首かけタオル',5]]},
  item:{label:'持ち物', opts:[['none','なし'],['backpack','リュック'],['camera','カメラ'],['mat','ヨガマット'],['basket','野菜かご'],['book','本'],['laptop','パソコン']]}
};
const DEFAULT_AVATAR = {gender:'f', age:'adult', hairStyle:'wave', hairColor:0x7a4a31, skin:0xffd2a2, face:'grin', topStyle:'twist', top:0x9daa8c, bottomStyle:'pants', bottom:0x2f2f34, shoes:0xf5f2ea, hat:'none', acc:'none', item:'none'};
/* 見本。選んだあとで1つずつ変えられる */
const look = (name, o) => ({name, look:{...DEFAULT_AVATAR, face:'smile', ...o}});
const PRESETS = [
  look('おでかけ', {gender:'m', hairStyle:'fluffy', hairColor:0x3a2a22, topStyle:'jacket', top:0x39435c, bottom:0x2f2f34, item:'backpack'}),
  look('ヨガ', {hairStyle:'bun', hairColor:0x6b432b, face:'laugh', topStyle:'tank', top:0xf4efe4, bottomStyle:'leggings', bottom:0x7d5f62, item:'mat'}),
  look('パーカー', {gender:'m', hairStyle:'short', hairColor:0x3a2a22, topStyle:'hoodie', top:0xf4efe4, bottomStyle:'shorts', shoes:0x33363d, hat:'backcap', acc:'headphones', item:'backpack'}),
  look('畑しごと', {hairStyle:'bob', hairColor:0x8a3f36, face:'grin', topStyle:'overalls', top:0xf4efe4, bottom:0x5f8058, shoes:0x7a5138, hat:'straw', item:'basket'}),
  look('カメラ', {gender:'m', hairStyle:'curly', hairColor:0x1d1b1f, topStyle:'knit', top:0xf4efe4, shoes:0x7a5138, acc:'glasses', item:'camera'}),
  look('スポーツ', {gender:'m', hairStyle:'spiky', hairColor:0xa8713d, face:'laugh', topStyle:'tee', top:0x2f2f34, bottomStyle:'shorts', hat:'band'}),
  look('読書', {hairStyle:'bob', hairColor:0xd57f93, topStyle:'blouse', top:0xf4efe4, bottomStyle:'skirt', bottom:0x7d5f62, shoes:0x7a5138, item:'book'}),
  look('アウトドア', {gender:'m', hairStyle:'short', hairColor:0x3a2a22, topStyle:'zip', top:0xd8a12f, bottom:0x6d7f54, shoes:0x7a5138, hat:'cap', acc:'beard', item:'backpack'}),
  look('白衣', {hairStyle:'bun', hairColor:0x1d1b1f, topStyle:'coat', top:0xf4efe4, shoes:0x33363d, item:'laptop'}),
  look('のんびり', {gender:'m', hairStyle:'fluffy', hairColor:0xc0a983, topStyle:'hoodie', top:0x2f2f34})
];

const ROOFS = [[0x3f8279,'青緑',0],[0xb8573f,'れんが',80],[0x55689a,'藍',80],[0x6b5847,'こげ茶',80]];
const DECOR = [
  {id:'bench', name:'木のベンチ', cost:60}, {id:'lamp', name:'庭のランプ', cost:80},
  {id:'scarecrow', name:'かかし', cost:100}, {id:'table', name:'お茶のテーブル', cost:120},
  {id:'fountain', name:'小鳥の水場', cost:180}
];
