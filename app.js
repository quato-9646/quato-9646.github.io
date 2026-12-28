
{
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=(x,d=1)=>x==null||isNaN(x)?'–':(x*100).toFixed(d)+'%';
const f1=x=>x==null||isNaN(x)?'–':Number(x).toFixed(1);
const f2=x=>x==null||isNaN(x)?'–':Number(x).toFixed(2);
const yen=x=>Math.round(x).toLocaleString('ja-JP')+'円';
const icon=(id,lab)=>`<svg class="i" ${lab?`role="img" aria-label="${lab}"`:'aria-hidden="true"'}><use href="#i-${id}"/></svg>`;
const STYLE=['逃げ','先行','差し','追込'];
const WIN_RATE=0.80, TRIO_RATE=0.75;
let heatT='quin', W=null, R=null, view='c4', sortKey='p', sortDir=-1, open=new Set();
let calc={f1:new Set(),f2:new Set(),f3:new Set(),wAxis:null,wPart:new Set(),wBox:new Set(),noTori:true,total:1000,kind:'tanpuku',budget:1000,type:'plan',mode:'top',axis:null,partners:new Set(),box:new Set(),stake:100,winStake:100};
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let edits=store.get('jp-odds',{});

/* ---- 確率の計算 ---- */
function norm(a){const s=a.reduce((x,y)=>x+y,0)||1;return a.map(x=>x/s)}
function trioMatrix(p){
 // 勝率 p から 3着内（順不同）の確率。2・3着は人気馬を割り引く補正（指数0.81, 0.65）
 p=norm(p);const q2=norm(p.map(x=>x**0.81)),q3=norm(p.map(x=>x**0.65)),n=p.length,out=new Map();
 for(let a=0;a<n;a++)for(let b=a+1;b<n;b++)for(let c=b+1;c<n;c++){
  const t=[a,b,c];let s=0;
  for(const[i,j,k]of[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]){const I=t[i],J=t[j],K=t[k];const d2=1-q2[I],d3=1-q3[I]-q3[J];if(d2>0&&d3>0)s+=p[I]*q2[J]/d2*q3[K]/d3}
  out.set(a+'-'+b+'-'+c,s)}
 return out}
function oddsOf(h){const e=edits[R.id]?.[h.num];return e?+e:(h.odds_real||h.odds)}
const RATE={win:.80,place:.80,wakuren:.775,quin:.775,wide:.775,trio:.75,exacta:.75,trif:.725};
const BETN={win:'単勝',place:'複勝',wakuren:'枠連',quin:'馬連',wide:'ワイド',trio:'3連複',exacta:'馬単',trif:'3連単'};
const ORD=t=>t==='exacta'||t==='trif',KN=t=>t==='trio'||t==='trif'?3:2;
function probs(p){
 p=norm(p);const n=p.length,q2=norm(p.map(x=>x**0.81)),q3=norm(p.map(x=>x**0.65));
 const trio=trioMatrix(p),place=new Array(n).fill(0),wide=new Map(),quin=new Map();
 for(const[k,v]of trio){const[a,b,c]=k.split('-').map(Number);place[a]+=v;place[b]+=v;place[c]+=v;
  for(const pr of[a+'-'+b,a+'-'+c,b+'-'+c])wide.set(pr,(wide.get(pr)||0)+v)}
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)quin.set(i+'-'+j,p[i]*q2[j]/(1-q2[i])+p[j]*q2[i]/(1-q2[j]));
 const exacta=new Map(),trif=new Map();
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){if(i===j)continue;const e=p[i]*q2[j]/(1-q2[i]);exacta.set(i+'>'+j,e);
  for(let k=0;k<n;k++){if(k===i||k===j)continue;const d=1-q3[i]-q3[j];if(d>0)trif.set(i+'>'+j+'>'+k,e*q3[k]/d)}}
 return{win:p,place,quin,wide,trio,exacta,trif}}
function compute(){
 const hs=R.horses;R._A=null;R._Q=null;R._P=probs(hs.map(h=>h.p));R._M=probs(hs.map(h=>1/Math.max(oddsOf(h),1.0)));
 R._pm=R._P.trio;R._mm=R._M.trio;
 const wk=P=>{const m=new Map();for(const[k,v]of P.exacta){const[i,j]=k.split('>').map(Number),a=hs[i].waku,b=hs[j].waku;if(!a||!b)continue;const key=Math.min(a,b)+'-'+Math.max(a,b);m.set(key,(m.get(key)||0)+v)}return m};
 R._P.wakuren=wk(R._P);R._M.wakuren=wk(R._M);
}
function pOf(t,k){const P=R._P[t];return Array.isArray(P)?P[+k]:P.get(k)}
function oddsFor(t,k){
 const hs=R.horses;
 if(t==='win')return{o:oddsOf(hs[+k]),src:edits[R.id]?.[hs[+k].num]||hs[+k].odds_real?'実':'予'};
 if(t==='trio'&&R.trio_odds){const nk=k.split('-').map(i=>hs[+i].num).sort((x,y)=>x-y).join('-');if(R.trio_odds[nk])return{o:R.trio_odds[nk],src:'実'}}
 const M=R._M[t],m=Array.isArray(M)?M[+k]:M.get(k);
 return{o:Math.min(t==='trif'?99999:9999,Math.max(t==='place'?1.1:1.2,RATE[t]/m)),src:'予'}}
function trioOdds(k){return oddsFor('trio',k)}
const numsOf=k=>String(k).includes('>')?String(k).split('>').map(i=>R.horses[+i].num).join('→'):String(k).split('-').map(i=>R.horses[+i].num).sort((a,b)=>a-b).join('-');

/* ---- 描画 ---- */
function nextUpdate(){
 // 定期更新の予定（日本時間）。曜日 0=日…6=土、[時,分,内容]
 const S={2:[[12,0,'次の週の重賞に切り替え']],4:[[19,0,'出馬表で作り直し']],5:[[19,0,'出馬表で作り直し']],
  6:[[8,30,'当日の馬場・オッズで作り直し'],...[10,11,12,13,14,15,16,17].map(h=>[h,10,'オッズと結果'])],
  0:[[8,30,'当日の馬場・オッズで作り直し'],...[10,11,12,13,14,15,16,17].map(h=>[h,10,'オッズと結果'])]};
 const now=new Date(Date.now()+9*3600e3),WD='日月火水木金土';
 for(let d=0;d<8;d++){const t=new Date(now.getTime()+d*864e5),w=t.getUTCDay();
  for(const[h,m,l]of S[w]||[]){if(d===0&&(h*60+m)<=now.getUTCHours()*60+now.getUTCMinutes())continue;
   const el=document.getElementById('nextup');if(el)el.textContent=`${d===0?'今日':d===1?'明日':`${t.getUTCMonth()+1}/${t.getUTCDate()}（${WD[w]}）`} ${h}:${String(m).padStart(2,'0')}ごろ（${l}）`;return}}
}
async function load(){
 W=(()=>{try{const t=document.getElementById('week-data');return t?JSON.parse(t.textContent):null}catch(e){return null}})();
 if(!W){try{const r=await fetch(new URL('week.json',location.href),{cache:'no-store'});W=await r.json()}catch(e){$('#main').innerHTML='<div class="empty">データを読み込めませんでした。ページを再読み込みしてください。</div>';return}}
 nextUpdate();
 $('#meta').innerHTML=`<span>対象 <b>${esc(W.range_label)}</b></span><span>更新 <b class="n">${esc(W.generated_at)}</b></span><span>オッズ <b>${esc(W.odds_note)}</b></span>`;
 $('#burger').onclick=openMenu;$('#curlab').onclick=openMenu;$('#mclose').onclick=closeMenu;$('#menu .dback').onclick=closeMenu;
 const want=location.hash.slice(1);
 // ページの種類（2026-12-18〜 レースごとに別ページ）: race=そのレースのページ、record=成績のページ、index=次のレースのページへ移る
 if(W.page==='record'){curLabel(true);renderRecord();return}
 if(W.page==='race'){select(W.current,false);return}
 const first=want==='record'&&(W.record||W.record_n)?{slug:'record'}:W.races.find(r=>r.slug===want)||W.races.find(r=>!r.result&&!isStarted(r))||W.races.find(r=>/G/.test(r.grade||''))||W.races[0];
 if(first&&W.page==='index'){location.replace(pageOf(first));return}
 if(first)select(first.slug,false);else $('#main').innerHTML='<div class="empty">今週の重賞はまだ登録されていません。毎週火曜に次の週の重賞へ切り替えます。</div>';
}
const nowJ=()=>new Date(Date.now()+9*3600e3);
function isStarted(r){const n=nowJ(),d=n.toISOString().slice(0,10).replace(/-/g,'');if(d!==r.date)return d>r.date;if(!r.post_time)return false;const[h,m]=r.post_time.split(':').map(Number);return n.getUTCHours()*60+n.getUTCMinutes()>=h*60+m}
let mday=null;
const CONFD={A:'自信あり。過去の同じランクのレースで、◎の3着内率は約80%・1着率は約42%でした。',B:'やや自信あり。過去の同じランクで、◎の3着内率は約73%・1着率は約39%。',C:'ふつう。過去の同じランクで、◎の3着内率は約67%・1着率は約34%。',D:'やや自信なし。過去の同じランクで、◎の3着内率は約57%・1着率は約28%。',E:'自信なし。過去の同じランクで、◎の3着内率は約52%・1着率は約24%。見送りも考えてください。'};
function confBox(r){const c=r.conf;return `<div class="confbox c${esc(c.rank)}"><span class="cr">${esc(c.rank)}</span><div><b>このレースの自信度 ${esc(c.rank)}</b><small>A（自信あり）〜E（自信なし）の5段階。◎がどれだけ当たりやすいレースかの目安です。</small><small>${CONFD[c.rank]||''}（2025年〜の約6,900レースでの実績）</small></div></div>`}
function honm(r){if(r.hon!=null)return r.hon;const h=[...(r.horses||[])].sort((a,b)=>b.p-a.p)[0];return h?`◎${h.num} ${h.name}`:''}
const pageOf=r=>r.slug==='record'?'record.html':`${r.slug}.html`;
function mrow(r){return `<a class="mr${r.result?' ended':''}" href="${esc(pageOf(r))}" data-slug="${esc(r.slug)}" aria-current="${!!(R&&R.slug===r.slug)}"><span class="no">${r.race_no}R</span><span class="tm">${esc(r.post_time||'')}</span><span class="rn">${(r.cf||r.conf?.rank)&&!r.result?`<span class="cf" title="自信度">${esc(r.cf||r.conf.rank)}</span>`:''}${esc(r.short||r.name)}${r.grade?`<span class="gr ${esc(r.grade)}">${esc(r.grade)}</span>`:''}${r.result?'<span class="end">終了</span>':''}<small>${esc(r.surface)}${r.distance}</small></span><span class="hm">${r.result?`1着 ${esc(r.result.order[0].num)}番`:r.stage==='登録'?'登録':esc(honm(r))}</span></a>`}
function renderMenu(){
 const days=[...new Set(W.races.map(r=>r.date))].sort();
 if(!mday||!days.includes(mday))mday=(R&&R.date)||days.find(d=>W.races.some(r=>r.date===d&&!r.result))||days[0];
 const rs=W.races.filter(r=>r.date===mday),vs=[...new Set(rs.map(r=>r.venue))],feat=W.races.filter(r=>/G/.test(r.grade||''));
 $('#mbody').innerHTML=`${feat.length?`<div class="mfeat" aria-label="今週の重賞">${feat.map(mrow).join('')}</div>`:''}
 ${days.length>1?`<div class="mdays" role="group" aria-label="開催日">${days.map(d=>`<button data-day="${d}" aria-pressed="${d===mday}">${esc(W.races.find(x=>x.date===d).date_label)}</button>`).join('')}</div>`:''}
 ${vs.map(v=>`<div class="mv"><h3>${esc(v)}</h3>${rs.filter(r=>r.venue===v).sort((a,b)=>a.race_no-b.race_no).map(mrow).join('')}</div>`).join('')}
 <div class="mlinks">${(W.record_n||W.record?.races?.length)?`<a href="record.html" data-slug="record">${icon('rec')}これまでの成績（${W.record_n||W.record.races.length}レース）</a>`:''}</div>`;
 if(!W.page)$('#mbody').querySelectorAll('[data-slug]').forEach(b=>b.onclick=e=>{e.preventDefault();closeMenu();select(b.dataset.slug,true)});
 $('#mbody').querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{mday=b.dataset.day;renderMenu()});
}
function openMenu(){renderMenu();$('#menu').hidden=false;document.body.classList.add('lock');$('#burger').setAttribute('aria-expanded','true');($('#mbody [aria-current=true]')||$('#mclose')).focus()}
function closeMenu(){$('#menu').hidden=true;document.body.classList.remove('lock');$('#burger').setAttribute('aria-expanded','false')}
function curLabel(rec){$('#curlab').innerHTML=rec||!R?'これまでの成績':`<small>${esc(R.date_short)}${esc(R.wd)} ${esc(R.venue)}${R.race_no}R</small>${esc(R.short||R.name)}`}
const DET={};
function loadDetail(r){if(!r.has_detail||r._det)return Promise.resolve();return DET[r.id]??=fetch(new URL('d/'+r.id+'.json',location.href),{cache:'no-store'}).then(x=>{if(!x.ok)throw 0;return x.json()}).then(d=>{r.horses.forEach(h=>Object.assign(h,d[String(h.num)]||{}));if(d._h2h)r.h2h=d._h2h;r._det=true}).catch(()=>{r._detfail=true})}
function select(slug,scroll){
 if(slug==='record'){curLabel(true);if(!W.page&&location.hash.slice(1)!=='record')history.replaceState(null,'','#record');renderRecord();if(scroll)window.scrollTo({top:0});return}
 R=W.races.find(r=>r.slug===slug);open=new Set();
 calc.axis=null;calc.partners=new Set();calc.box=new Set();
 const top=[...R.horses].map((h,i)=>[h,i]).sort((a,b)=>b[0].p-a[0].p);
 if(top.length){calc.axis=top[0][1];top.slice(1,6).forEach(x=>calc.partners.add(x[1]));top.slice(0,5).forEach(x=>calc.box.add(x[1]))}
 calc.f1=new Set(top.slice(0,1).map(x=>x[1]));calc.f2=new Set(top.slice(0,4).map(x=>x[1]));calc.f3=new Set(top.slice(0,6).map(x=>x[1]));
 calc.wAxis=top[0]?.[0].waku??null;calc.wPart=new Set(top.slice(1,5).map(x=>x[0].waku).filter(Boolean));calc.wBox=new Set(top.slice(0,4).map(x=>x[0].waku).filter(Boolean));
 if(calc.type==='wakuren'&&!R.drawn)calc.type='plan';
 curLabel();
 if(!W.page&&location.hash.slice(1)!==slug)history.replaceState(null,'','#'+slug);
 compute();renderMain();
 const r0=R;loadDetail(R).then(()=>{if(R!==r0)return;if(!R.light)renderH2H();if(!$('#drawer').hidden)renderDrawer()});
 if(scroll)window.scrollTo({top:0});
}
function renderMain(){
 const r=R;
 $('#main').innerHTML=`
 <div class="head">
  <h1>${esc(r.name)}${r.grade?`<span class="gr ${esc(r.grade)}">${esc(r.grade)}</span>`:''}</h1>
  <div class="facts">
   <span><small>日時</small><span class="n">${esc(r.date_short)}</span>${esc(r.wd)} <span class="n">${esc(r.post_time||'')}</span></span>
   <span><small>コース</small>${esc(r.venue)}${esc(r.race_no)}R <span class="n">${esc(r.surface)}${esc(r.distance)}m</span>${esc(r.turn?r.turn+'回り':'')}</span>
   <span><small>頭数</small><span class="n">${r.n}</span>頭</span>
   <span><small>条件</small>${esc(r.category)} ${esc(r.weight_type)}</span>
   ${r.track?`<span><small>馬場</small>${esc(r.surface)} <span class="n">${esc(r.track.cond)}</span><small>（${esc(r.track.cond_note)}）</small></span>`:''}
   ${r.track&&r.track.cushion!=null?`<span><small>クッション値</small><span class="n">${f1(r.track.cushion)}</span>${esc(r.track.cushion_label)}<small>（${esc(r.track.cushion_at)}測定）</small></span>`:''}
  </div>
  ${r.note&&r.note.url?`<aside class="notebox" aria-label="サイト作成者の予想">
   <div class="nb-l"><span class="nb-tag">${icon('list')}サイト作成者の予想（note・有料）</span>
   <b class="nb-t">${esc(r.note.title)}</b>
   <p>${esc(r.note.teaser||'本命・対抗と理由、全頭の4角位置取り予想図、3連複の買い目、穴馬をnoteで公開しています。')}</p></div>
   <a class="nb-btn" href="${esc(r.note.url)}" target="_blank" rel="noopener">noteで読む${r.note.price?`<span class="n">${esc(r.note.price)}円</span>`:''}</a>
  </aside>`:''}
  ${r.conf?confBox(r):''}
  ${r.vol&&!r.result?volBox(r):''}
  ${r.result?`<div class="flag">${icon('done')}レースは終了しました。結果と、おすすめの買い方の当たり外れを下に載せています。</div>`:r.stage==='登録'?`<div class="flag">${icon('info')}特別登録の段階の予想です（登録${r.registered||r.n}頭、出走できるのは${r.capacity||'–'}頭まで）。騎手・枠順は未定で、出走しない馬も含みます。出馬表が出たら作り直します。</div>`:r.drawn?'':`<div class="flag">${icon('info')}枠順は未確定です。馬番は仮の番号で、枠の有利不利は予想に入っていません。</div>`}
 </div>
 ${r.result?'<section id="s-result" class="result"></section>':''}
 <section id="s-pace"><h3>${icon('pace')}展開の予報</h3>
  <p class="lead">各馬の近走の通過順から、序盤と4コーナーの位置を予想しました。ペースは過去${W.pace_sample||''}の重賞で、逃げ・先行馬の数とペースの関係から出した確率です。</p>
  <div class="pace"><div class="fc" id="fc"></div>
  <div><div class="strip-tools"><div class="tog" role="group" aria-label="隊列の時点">
   <button data-v="early" aria-pressed="${view==='early'}">序盤</button><button data-v="c4" aria-pressed="${view==='c4'}">4コーナー</button></div>
   <span class="note" style="margin:0">内ラチを上、進行方向を右に描いています</span></div>
   <div class="strip-scroll"><div class="strip" id="strip"><svg></svg></div></div>
   <div class="legend"><span><i style="box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--strong)"></i>総合勝率の上位3頭</span><span><i></i>丸の色は枠の色</span><span><i class="dash"></i>近走の通過順なし（位置は推定）</span></div>
  </div></div>
 </section>
 ${r.training?`<section id="s-train"><h3>${icon('style')}追い切りタイム（参考）</h3>
  <p class="lead">${esc(r.training.src)}の主な馬のタイムです（秒、6F＝ゴールまで1200m、1F＝最後の200m）。コースが違う馬どうし（栗東CWと美浦Dなど）は、そのまま比べられません。<b>予想の勝率には入れていません。</b>記録がたまったら、当たりやすさとの関係を確かめます。</p>
  <div class="tbl-scroll"><table class="mini"><thead><tr><th>馬番</th><th>馬名</th>${r.training.rows.some(x=>x.course)?'<th>コース</th>':''}${r.training.rows.some(x=>x.fin)?'<th class="r">最終 6F</th><th class="r">最終 1F</th>':''}<th class="r">1週前 6F</th><th class="r">1週前 1F</th></tr></thead><tbody>
  ${r.training.rows.map(x=>`<tr><td class="n">${x.num??'–'}</td><td style="white-space:nowrap">${esc(x.name)}${x.num==null?' <small>（出走せず）</small>':''}</td>${r.training.rows.some(y=>y.course)?`<td style="white-space:nowrap">${esc(x.course||'–')}</td>`:''}${r.training.rows.some(y=>y.fin)?`<td class="r n">${x.fin?x.fin['6F'].toFixed(1):'–'}</td><td class="r n">${x.fin?x.fin['1F'].toFixed(1):'–'}</td>`:''}<td class="r n">${x.w1?x.w1['6F'].toFixed(1):'–'}</td><td class="r n">${x.w1?x.w1['1F'].toFixed(1):'–'}</td></tr>`).join('')}
  </tbody></table></div></section>`:''}
 ${r.light?'':`<section id="s-scn"><h3>${icon('style')}ペース別の勝率</h3>
  <p class="lead">ペースがハイ・ミドル・スローになった場合に、各馬の勝率がどう変わるかの試算です（％は元の勝率からの増減の割合）。過去の重賞で「ペース×脚質」ごとの3着内率の差を使って、勝率を補正しました。上の予報の確率で3つを平均すると、ほぼ元のAI勝率に戻ります。</p>
  <div class="tbl-scroll"><table class="scn" id="scn"></table></div></section>`}
 <section id="s-board"><div class="board"><div>
  <h3>${icon('list')}予想表</h3>
  <p class="lead">${R.light?`勝率は「総合勝率」です。JRAの全レースの戦績・スピード指数・騎手・調教師・枠・位置取りから出したAI勝率（下の小さい数字）と、人気から見た勝率を合わせています。${R.blend_src==='odds'?'人気はJRAの発売中オッズの順です。':'オッズの発売前は、予想人気で計算しています。'}予想オッズの欄は書き換えられます。期待値＝勝率×オッズで、1.00を超えると黒地で示します。馬名を押すと近走が開きます。`:R.horses.some(h=>h.p_ai!=null)?`勝率は「総合勝率」です。オッズや人気を使わずに10年以上分の重賞データ（戦績・適性・騎手・血統・枠・脚質・馬場）と2021年からの全レースのスピード指数から出したAI勝率（下の小さい数字）と、人気から見た勝率を3対7で合わせています。${R.blend_src==='odds'?'人気はJRAの発売中オッズの順です。':'オッズの発売前は、予想人気で計算しています。'}予想オッズの欄は書き換えられます。期待値＝勝率×オッズで、1.00を超えると黒地で示します。`:'このレースの勝率は、オッズや人気を使わないAI勝率です（総合勝率の導入前）。予想オッズの欄は書き換えられます。期待値＝勝率×オッズで、1.00を超えると黒地で示します。'}馬名を押すと、過去10走の詳細・位置取りの推移・条件別成績・対戦・予想の根拠が開きます。</p>
  <div class="sortbar" id="sortbar" role="group" aria-label="予想表の並び替え"></div>
  <div class="tbl-scroll"><table class="main" id="tbl"></table></div>
 </div><aside class="calc" id="calc" aria-label="期待値の計算"></aside></div></section>
 <section id="s-heat"><h3>${icon('gate')}組み合わせマップ（馬連・ワイド）</h3>
  <p class="lead">2頭の組み合わせごとに、当たる確率を色の濃さで示しています（濃いほど当たりやすい）。マスの数字は当たる確率（%）で、期待値が1.00以上のマスは枠線で囲んでいます。マスを押すと確率・予想オッズ・期待値が出ます。</p>
  <div class="strip-tools"><div class="tog" role="group" aria-label="券種"><button data-h="quin" aria-pressed="true">馬連</button><button data-h="wide" aria-pressed="false">ワイド</button></div><span class="note" id="heatinfo" style="margin:0" aria-live="polite"></span></div>
  <div class="tbl-scroll"><table class="heat" id="heat"></table></div></section>
 ${r.light?'':`<section id="s-bias"><h3>${icon('gate')}このコースの有利不利</h3>
  <p class="lead">${esc(r.course.label)}で行われた重賞 ${r.course.races}レース（${esc(r.course.from)}〜${esc(r.course.to)}）の集計です。指数は「頭数から見た平均の3着内率」を1.00とした比率で、標本が少ないほど1.00に寄せています。破線が平均です。</p>
  <div id="now"></div>
  <div class="bias" id="bias"></div></section>
 <section id="s-h2h"><h3>${icon('jk')}出走馬どうしの対戦</h3><p class="lead">今回の出走馬が同じレースに出ていたときの着順です。新しい順に並べ、今回の出走馬だけを着順の順に示しています。</p><div id="h2h"></div></section>
 <section id="s-hist" class="hist"><h3>${icon('hist')}過去の結果</h3><p class="lead">同じレースの過去の上位3頭です（JRA公式の成績から）。通過順は各コーナーの順位です。</p><div id="hist"></div></section>`}
 <section id="s-method" class="method"><h3 style="color:var(--ink)">${icon('info')}この予想について</h3><div id="method"></div></section>`;
 document.querySelectorAll('.tog button[data-v]').forEach(b=>b.onclick=()=>{view=b.dataset.v;document.querySelectorAll('.tog button[data-v]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.v===view));drawStrip()});
 if(R.result)renderResult();renderPace();if(!r.light)renderScn();renderTable();renderCalc();renderHeat();if(!r.light){renderBias();renderNow();renderH2H();renderHist()}renderMethod();
 document.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{heatT=b.dataset.h;document.querySelectorAll('[data-h]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.h===heatT));renderHeat()});
 const s=$('#strip');if(window._ro)window._ro.disconnect();window._ro=new ResizeObserver(drawStrip);window._ro.observe(s);
}
function renderPace(){
 const p=R.pace,lab={H:'ハイ',M:'ミドル',S:'スロー'},best=['H','M','S'].sort((a,b)=>p[b]-p[a])[0];
 $('#fc').innerHTML=`<div class="big">${lab[best]}ペース寄り</div>
 <div class="why">逃げ候補 <span class="n">${p.n_front}</span>頭、先行 <span class="n">${p.n_lead}</span>頭。${esc(p.comment||'')}</div>
 ${p.finish?`<div class="fin2"><small>直線の形の見込み</small><b>${esc(p.finish.label)}寄り</b><span>${esc(p.finish.why)}。このコースの過去のラップと、今回の逃げ・先行馬の数から見ています。</span></div>`:''}
 <div class="seg" role="img" aria-label="ハイ${pct(p.H,0)} ミドル${pct(p.M,0)} スロー${pct(p.S,0)}">
 ${['H','M','S'].map(k=>`<div class="${k}" style="width:${Math.max(p[k]*100,14)}%">${lab[k]} ${pct(p[k],0)}</div>`).join('')}</div>
 <p class="note">ペースは前半3ハロンと上がり3ハロンの差で分類しています（差が1秒超でハイ・スロー）。</p>`;
}
function drawStrip(){
 const box=$('#strip');if(!box)return;const s=box.querySelector('svg'),Wd=box.clientWidth,H=box.clientHeight;
 const hs=R.horses,n=hs.length,padL=Wd<520?28:54,padR=Wd<520?30:70,top=44,bot=H-30,lanes=6;
 const key=view==='early'?'early':'c4';
 const ranks=hs.map(h=>h.pos[key]);
 const pl=[];
 const order=hs.map((h,i)=>i).sort((a,b)=>ranks[a]-ranks[b]);
 const rad=Math.max(Wd<520?9.5:11,Math.min(15,(Wd-padL-padR)/n*0.62));
 for(const i of order){
  const h=hs[i],x=padL+(Wd-padL-padR)*(1-(ranks[i]-1)/Math.max(n-1,1));
  let lane=Math.min(lanes-1,Math.round((h.lane??0.5)*(lanes-1)));
  while(pl.some(q=>Math.abs(q.x-x)<rad*2.1&&q.lane===lane))lane++;
  pl.push({x,lane,i});
 }
 const maxLane=Math.max(lanes,...pl.map(q=>q.lane+1)),ly=l=>top+14+(bot-top-28)*(l/(maxLane-1));
 const zone=['逃げ','先行','差し','追込'];
 let g=`<line x1="${padL-20}" y1="${top}" x2="${Wd-12}" y2="${top}" stroke="var(--strong)" stroke-width="3"/>
 <text x="${padL-20}" y="${top-10}" font-size="12" fill="var(--sub)">内ラチ</text>
 <line x1="${padL-20}" y1="${bot}" x2="${Wd-12}" y2="${bot}" stroke="var(--rule)" stroke-width="1.5"/>
 <path d="M${Wd-48} ${top-14}h30m-7 -5l7 5-7 5" stroke="var(--strong)" stroke-width="1.6" fill="none"/>
 <text x="${Wd-56}" y="${top-10}" font-size="12" text-anchor="end" fill="var(--sub)">進行方向</text>
 <text x="${Wd-padR+10}" y="${bot+20}" font-size="12" fill="var(--sub)" text-anchor="middle">先頭</text>
 <text x="${padL}" y="${bot+20}" font-size="12" fill="var(--sub)" text-anchor="middle">最後方</text>`;
 const mk={};[...hs.keys()].sort((a,b)=>hs[b].p-hs[a].p).slice(0,3).forEach((i,k)=>mk[i]=['◎','○','▲'][k]);
 for(const q of pl){
  const h=hs[q.i],y=ly(q.lane),w=h.waku||0,m=mk[q.i];
  const fill=w?`var(--g${w})`:'var(--soft)',tc=w&&![1,5,7,8].includes(w)?'#fff':(w?'#000':'var(--ink)');
  g+=`<g class="hz" style="transform:translate(${q.x}px,${y}px)"><title>${esc(h.num)} ${esc(h.name)}（${esc(STYLE[h.style]??'脚質不明')}）AI勝率${pct(h.p)}</title>
  ${m?`<circle r="${rad+4.5}" fill="none" stroke="var(--strong)" stroke-width="2.4"/>`:''}
  <circle r="${rad}" fill="${fill}" stroke="${w===1||!w?'var(--strong)':'light-dark(#000,#ddd)'}" stroke-width="1.4" ${h.known?'':'stroke-dasharray="3 3"'}/>
  <text y="5" text-anchor="middle" font-family="Barlow Semi Condensed,sans-serif" font-weight="700" font-size="${rad*1.05}" fill="${tc}">${esc(h.num)}</text></g>`;
 }
 s.innerHTML=g;
}
function renderTable(){
 const hs=R.horses.map((h,i)=>({...h,_i:i,_o:oddsOf(h),_ev:h.p*oddsOf(h)}));
 const get={num:h=>h.num,p:h=>h.p,p3:h=>h.p3,o:h=>h._o,ev:h=>h._ev,st:h=>h.style??9}[sortKey];
 hs.sort((a,b)=>(get(a)-get(b))*sortDir);
 const th=(k,l,cls='')=>`<th class="${cls}"><button data-k="${k}" ${sortKey===k?`aria-sort="${sortDir<0?'descending':'ascending'}"`:''}>${l}${sortKey===k?icon('sort'):''}</button></th>`;
 const maxp=Math.max(...hs.map(h=>h.p));
 const rows=hs.map(h=>{const ed=edits[R.id]?.[h.num];return `
 <tr class="h" data-i="${h._i}" tabindex="0" aria-haspopup="dialog">
  <td class="c-mk mark">${esc(h.mark||'')}</td>
  <td class="c-g"><span class="gate w${h.waku||0}">${esc(h.num)}</span></td>
  <td class="c-nm nm"><b>${esc(h.name)}</b><small>${esc(h.sexage)} ${f1(h.kinryo)}kg 父${esc(h.sire||'–')}<span class="only-s"> ${esc(h.jockey)} ${esc(STYLE[h.style]??'')}</span></small></td>
  <td class="c-jk">${esc(h.jockey)}</td>
  <td class="c-st">${esc(STYLE[h.style]??'–')}</td>
  <td class="c-p r"><span class="cell-l">勝率</span><span class="pbar"><span class="hide-s" style="width:${Math.round(h.p/maxp*44)}px"></span><b class="n">${pct(h.p)}</b></span>${h.p_ai!=null?`<small class="aip n">AI ${pct(h.p_ai)}</small>`:''}</td>
  <td class="c-p3 r"><span class="cell-l">3着内</span><span class="n">${pct(h.p3,0)}</span></td>
  <td class="c-o r"><span class="cell-l">予想オッズ</span><input class="odds ${ed?'edited':''}" inputmode="decimal" aria-label="${esc(h.name)}の単勝オッズ" data-num="${h.num}" value="${f1(h._o)}"></td>
  <td class="c-ev r"><span class="cell-l">期待値</span><span class="ev ${h._ev>=1?'hi':''}">${f2(h._ev)}</span></td>
 </tr>`}).join('');
 $('#tbl').innerHTML=`<thead><tr><th></th>${th('num','馬番')}<th>馬名</th><th class="c-jk">騎手</th>${th('st','脚質')}${th('p','勝率','r')}${th('p3','3着内','r')}${th('o','予想オッズ','r')}${th('ev','期待値','r')}</tr></thead><tbody>${rows}</tbody>`;
 const SB=[['num','馬番'],['p','勝率'],['o','オッズ'],['ev','期待値']];
 const sb=$('#sortbar');if(sb){sb.innerHTML='<span class="sl">並び替え</span>'+SB.map(([k,l])=>`<button data-k="${k}" aria-pressed="${sortKey===k}" aria-label="${l}で並び替え${sortKey===k?(sortDir<0?'（大きい順）':'（小さい順）'):''}">${l}${sortKey===k?`<span class="dir" aria-hidden="true">${sortDir<0?'▼':'▲'}</span>`:''}</button>`).join('')+`<span class="hint">${(SB.find(x=>x[0]===sortKey)||[,'脚質'])[1]}の${sortDir<0?'大きい順':'小さい順'}。同じボタンをもう一度押すと逆になります。</span>`;}
 const sortBy=k=>{if(sortKey===k)sortDir*=-1;else{sortKey=k;sortDir=k==='num'||k==='st'||k==='o'?1:-1}renderTable()};
 $('#tbl').querySelectorAll('th button').forEach(b=>b.onclick=()=>sortBy(b.dataset.k));
 if(sb)sb.querySelectorAll('button').forEach(b=>b.onclick=()=>{sortBy(b.dataset.k);sb.querySelector(`[data-k="${b.dataset.k}"]`)?.focus()});
 $('#tbl').querySelectorAll('tr.h').forEach(tr=>{
  const tog=e=>{if(e.target.closest('input'))return;openHorse(+tr.dataset.i,tr)};
  tr.onclick=tog;tr.onkeydown=e=>{if(e.target.closest('input'))return;if(e.key==='Enter'||e.key===' '){e.preventDefault();tog(e)}};
 });
 $('#tbl').querySelectorAll('input.odds').forEach(inp=>{
  inp.onchange=()=>{const v=parseFloat(inp.value);(edits[R.id]??={});if(v>=1)edits[R.id][inp.dataset.num]=v;else delete edits[R.id][inp.dataset.num];store.set('jp-odds',edits);compute();renderTable();renderCalc();renderHeat()};
  inp.onclick=e=>e.stopPropagation();
 });
}

function gateB(h,sm){return `<span class="gate w${h.waku||0}"${sm?' style="width:22px;height:22px;font-size:13px"':''}>${esc(h.num)}</span>`}
const byNum=n=>R.horses.find(h=>h.num===n);
function renderScn(){
 const hs=[...R.horses].sort((a,b)=>b.p-a.p);
 const cell=h=>k=>{const v=h.scn?.[k]??h.p,r=v/h.p-1;return `<td class="r"><b class="n">${pct(v)}</b><small class="n ${r>=0.03?'up':''}">${r>=0?'+':''}${(r*100).toFixed(0)}%</small></td>`};
 const row=h=>`<tr><td class="nm">${gateB(h,1)} ${esc(h.name)}</td><td>${esc(STYLE[h.style]??'–')}</td><td class="r n">${pct(h.p)}</td>${['H','M','S'].map(cell(h)).join('')}</tr>`;
 const mv=k=>{const x=[...hs].filter(h=>h.style!=null).sort((a,b)=>(b.scn[k]/b.p)-(a.scn[k]/a.p))[0];return x?`${PACE[k]}なら ${x.num}番 ${esc(x.name)}（${STYLE[x.style]}）`:''};
 $('#scn').innerHTML=`<caption class="note" style="text-align:left;caption-side:top;margin-bottom:8px">いちばん上がる馬：${['H','M','S'].map(mv).filter(Boolean).join('／')}</caption>
 <thead><tr><th>馬</th><th>脚質</th><th class="r">勝率</th><th class="r">ハイなら（${pct(R.pace.H,0)}）</th><th class="r">ミドルなら（${pct(R.pace.M,0)}）</th><th class="r">スローなら（${pct(R.pace.S,0)}）</th></tr></thead>
 <tbody>${hs.slice(0,8).map(row).join('')}</tbody><tbody class="more" hidden>${hs.slice(8).map(row).join('')}</tbody>`;
 if(hs.length>8){const b=document.createElement('button');b.className='btn';b.style.marginTop='10px';b.textContent=`残り${hs.length-8}頭も表示`;b.onclick=()=>{$('#scn .more').hidden=false;b.remove()};$('#scn').after(b)}
}
function renderHeat(){
 const el=$('#heat');if(!el)return;const hs=R.horses,ord=[...hs.keys()].sort((a,b)=>hs[a].num-hs[b].num),t=heatT;
 let mx=0;const ev={};
 for(let a=0;a<ord.length;a++)for(let b=a+1;b<ord.length;b++){const i=Math.min(ord[a],ord[b]),j=Math.max(ord[a],ord[b]),k=i+'-'+j,o=oddsFor(t,k).o,p=pOf(t,k);ev[k]=[p*o,p,o];mx=Math.max(mx,p)}
 const sh=p=>{const x=Math.min(1,p/mx);return `background:color-mix(in srgb,var(--strong) ${Math.round(x*92)}%,var(--bg));color:${x>0.5?'var(--inv)':'var(--ink)'}`};
 el.innerHTML=`<thead><tr><th></th>${ord.map(i=>`<th class="c">${gateB(hs[i],1)}</th>`).join('')}</tr></thead><tbody>${ord.map((i,ri)=>`<tr><th class="c">${gateB(hs[i],1)}</th>${ord.map((j,ci)=>{if(ci<=ri)return '<td class="x"></td>';const k=Math.min(i,j)+'-'+Math.max(i,j),[v,p,o]=ev[k];
  return `<td><button class="hc ${v>=1?'on':''}" style="${sh(p)}" data-k="${k}" aria-label="${hs[i].num}-${hs[j].num} 確率${pct(p)} 期待値${f2(v)}">${p>=0.0995?(p*100).toFixed(0):(p*100).toFixed(1)}</button></td>`}).join('')}</tr>`).join('')}</tbody>`;
 el.querySelectorAll('.hc').forEach(b=>b.onclick=()=>{const[v,p,o]=ev[b.dataset.k];$('#heatinfo').textContent=`${BETN[t]} ${numsOf(b.dataset.k)}：当たる確率${pct(p)}、予想オッズ${f1(o)}倍、期待値${f2(v)}`});
 $('#heatinfo').textContent='マスを押すと詳しい数字が出ます';
}
function renderNow(){
 const b=R.bias;
 if(!b){$('#now').innerHTML='';return}
 const hs=R.horses,ming=new Set(R.drawn?hs.map(h=>['内（馬番が前1/3）','中','外（後ろ1/3）'][Math.min(2,Math.floor((h.num-1)/R.n*3))]):[]);
 $('#now').innerHTML=`<div class="nowbox"><h4>${icon('pos')}今開催の馬場傾向（${esc(R.venue+R.surface)}・${esc(b.days.join('、'))}の${b.races}レース、最終日の馬場${esc(b.cond||'')}）</h4>
 <p class="s">このレースと同じ開催の、前の日までの全クラスの結果です。距離はまちまちで、数日分の小さな標本です。序盤の位置はレースの結果の数字なので、当日の傾向をつかむ目安として見てください。</p>
 <div class="bias">${['gate','pos'].map(k=>`<div><h4>${k==='gate'?'馬番の内外':'序盤（最初のコーナー）の位置'}</h4>${bars(b[k],new Set(),x=>esc(x.k))}</div>`).join('')}</div>
 <details><summary>各レースの勝ち馬を見る</summary><div class="tbl-scroll"><table class="mini"><thead><tr><th>日</th><th>R</th><th>レース</th><th class="r">距離</th><th>ペース</th><th class="r">馬番/頭数</th><th class="r">人気</th><th>通過</th></tr></thead><tbody>${b.winners.map(w=>`<tr><td class="n">${esc(w.date.slice(4,6)*1+'/'+w.date.slice(6)*1)}</td><td class="n">${w.no}</td><td>${esc(w.name)}</td><td class="r n">${w.dist}${esc(w.inout||'')}</td><td>${esc({H:'ハイ',M:'ミドル',S:'スロー'}[w.pace]||'–')}</td><td class="r n">${w.num}/${w.n}</td><td class="r n">${w.pop??''}</td><td class="n">${esc(w.passage)}</td></tr>`).join('')}</tbody></table></div></details></div>`;
}
function renderH2H(){
 if(!$('#h2h'))return;
 if(R.has_detail&&!R._det){$('#h2h').innerHTML=`<p class="note">${R._detfail?'対戦の記録を読み込めませんでした。':'読み込んでいます…'}</p>`;return}
 const m=R.h2h?.meets||[];
 $('#h2h').innerHTML=m.length?`<div class="tbl-scroll"><table class="mini h2h"><thead><tr><th>日付</th><th>レース</th><th>今回の出走馬の着順</th></tr></thead><tbody>${m.map(x=>`<tr><td class="n">${esc(x.date.slice(0,4)+'/'+x.date.slice(4,6)*1+'/'+x.date.slice(6)*1)}</td><td>${esc(x.venue)} ${esc(x.race)}</td><td><div class="fin">${x.res.map(([n,r])=>{const h=byNum(n);return h?`<span>${gateB(h,1)}<small>${r}着</small></span>`:''}).join('')}</div></td></tr>`).join('')}</tbody></table></div>`:'<p class="note">今回の出走馬どうしが同じレースに出た記録はありません。</p>';
}
/* ---- 馬の詳細 ---- */
let dTab='runs',lastFocus=null;
function openHorse(i,from){
 lastFocus=from||document.activeElement;const h=R.horses[i];const dr=$('#drawer');dr.dataset.i=i;
 dr.hidden=false;document.body.classList.add('lock');renderDrawer();dr.querySelector('.dclose').focus();
}
function closeHorse(){const dr=$('#drawer');dr.hidden=true;document.body.classList.remove('lock');lastFocus&&lastFocus.focus&&lastFocus.focus()}
function renderDrawer(){
 const dr=$('#drawer'),h=R.horses[+dr.dataset.i],o=oddsOf(h),ev=h.p*o;
 const tabs=R.light?[['runs','近走'],['pos','位置取りの推移']]:[['runs','過去10走'],['pos','位置取りの推移'],['fit','条件別の成績'],['vs','対戦'],['why','予想の根拠'],['all','全戦績']];
 if(!tabs.some(x=>x[0]===dTab))dTab=tabs[0][0];
 dr.querySelector('.dpanel').innerHTML=`<div class="dhead"><div>${gateB(h)} <span class="mark">${esc(h.mark||'')}</span></div>
  <div class="dname"><h2 id="dtitle">${esc(h.name)}</h2><p>${esc(h.sexage)}・${f1(h.kinryo)}kg・${esc(h.jockey)}${h.trainer?'・'+esc(h.trainer)+'厩舎':''}</p><p class="sub">父 ${esc(h.sire||'–')}／母 ${esc(h.dam||'–')}（母の父 ${esc(h.bms||'–')}）</p></div>
  <button class="dclose" aria-label="閉じる"><svg class="i" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="dkpi"><span><small>総合勝率</small><b class="n">${pct(h.p)}</b></span>${h.p_ai!=null?`<span><small>AI勝率（オッズなし）</small><b class="n">${pct(h.p_ai)}</b></span><span><small>人気から見た勝率</small><b class="n">${pct(h.pq)}</b></span>`:''}<span><small>3着内</small><b class="n">${pct(h.p3,0)}</b></span>${h.hole!=null?`<span><small>穴馬モデルの3着内</small><b class="n">${pct(h.hole,0)}</b></span>`:''}<span><small>予想オッズ</small><b class="n">${f1(o)}</b></span><span><small>単勝期待値</small><b class="n ${ev>=1?'evb':''}">${f2(ev)}</b></span><span><small>脚質</small><b>${esc(STYLE[h.style]??'–')}</b></span>
  ${R.light?'':`<span><small>ペース別勝率</small><b class="n sc">H ${pct(h.scn?.H)} / M ${pct(h.scn?.M)} / S ${pct(h.scn?.S)}</b></span>`}
  ${h.apt?`<span><small>走りやすい形（近10走で速い時計が出たとき）</small><b class="aptl">${esc([h.apt.shape.join('・'),h.apt.pos,h.apt.gate?h.apt.gate+'のとき':null].filter(Boolean).join('／')||'はっきりした傾向なし')}</b></span>
  ${h.apt.fit_rank?`<span><small>今回の流れ・位置に近いレースでの指数</small><b class="n">メンバー${h.apt.fit_rank}位</b></span>`:''}`:''}</div>
  <div class="tabs" role="tablist">${tabs.map(([k,l])=>`<button role="tab" data-d="${k}" aria-selected="${dTab===k}">${l}</button>`).join('')}</div>
  <div class="dbody">${dBody(h)}</div>`;
 dr.querySelector('.dclose').onclick=closeHorse;
 dr.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{dTab=b.dataset.d;renderDrawer()});
 dr.querySelectorAll('table.runs2').forEach(t=>{const hd=[...t.tHead.rows[0].cells].map(c=>c.textContent);[...t.tBodies[0].rows].forEach(r=>[...r.cells].forEach((c,i)=>c.dataset.l=hd[i]||''))});
 if(dTab==='pos'){const f=dr.querySelector('#posfig');if(f){const ro=new ResizeObserver(()=>drawPos(h,f));ro.observe(f);drawPos(h,f)}}
}
const PACE={H:'ハイ',M:'ミドル',S:'スロー'};
const ymd=d=>`${d.slice(2,4)}/${d.slice(4,6)*1}/${d.slice(6)*1}`;
function rk(x){return x.rank!=null?`<b class="rk ${x.rank<=3?'t3':''}">${x.rank}</b>`:`<b class="rk">${esc(x.rank_raw||'–')}</b>`}
function dBody(h){
 if(R.has_detail&&!R._det&&dTab!=='why')return `<p class="note">${R._detfail?'詳細を読み込めませんでした。https://quato-9646.github.io/ で開くと見られます。':'読み込んでいます…'}</p>`;
 if(dTab==='runs'){const rs=h.runs||[];if(!rs.length)return '<p class="note">JRAの記録がありません（初出走・外国馬など）。</p>';
  return `<p class="note">JRA公式の各レースの結果から。上がりの（ ）はメンバー内の順位、ペースの数字は前半3ハロン−上がり3ハロン、タイム差は勝ち馬との差（勝った場合は2着との差ではなく0.0）です。</p>
  <div class="tbl-scroll"><table class="runs2 stack"><thead><tr><th>日付</th><th>レース</th><th>コース・馬場</th><th class="r">馬番/頭数</th><th class="r">人気</th><th class="r">着順</th><th class="r">タイム差</th><th>通過</th><th class="r">上がり</th><th>ペース</th><th>騎手・斤量</th><th class="r">馬体重</th><th>相手（勝ち馬/2着）</th></tr></thead><tbody>
  ${rs.map(x=>`<tr><td class="n">${ymd(x.date)}</td><td>${esc(x.race)}${x.grade&&/G/.test(x.grade)?` <span class="gr">${esc(x.grade)}</span>`:''}</td><td>${esc(x.venue)}${esc(x.surface||'')}${x.distance||''} ${esc(x.cond||'')}</td><td class="r n">${x.num??'–'}/${x.n??'–'}</td><td class="r n">${x.pop??'–'}</td><td class="r">${rk(x)}</td><td class="r n">${x.diff!=null?f1(x.diff):'–'}</td><td class="n">${esc(x.passage||'–')}</td><td class="r n">${x.last3f?f1(x.last3f):'–'}${x.l3f_rank?`<small>（${x.l3f_rank}）</small>`:''}</td><td>${x.pace?`${PACE[x.pace]} <small class="n">${f1(x.f3)}-${f1(x.l3)}</small>`:'–'}</td><td>${esc(x.jockey||'')} <small class="n">${x.kinryo?f1(x.kinryo):''}</small></td><td class="r n">${x.bw??'–'}</td><td>${esc(x.rival||'')}</td></tr>`).join('')}</tbody></table></div>`}
 if(dTab==='pos')return `<p class="note">近走の最初のコーナー（点線）と最後のコーナー（実線）の位置を、頭数で割って比べています。上ほど前です。黒丸は3着以内。下の数字は上がりの順位です。</p><div class="fig" id="posfig" style="min-height:260px"><svg></svg></div>`;
 if(dTab==='fit'){const sp=h.splits||[],ov=h.overpop||{};
  return `<p class="note">JRA公式の全戦績から。左から 1着-2着-3着-着外。太字は今回のレースの条件に当てはまる行です。</p>
  <div class="tbl-scroll"><table class="mini fit"><thead><tr><th>条件</th><th class="r">成績</th><th class="r">勝率</th><th class="r">3着内率</th><th style="width:30%"></th></tr></thead><tbody>${sp.map(x=>{const[n,a,b,c,d]=x.rec,r3=(a+b+c)/n;return `<tr class="${x.cur?'cur':''}"><td>${esc(x.label)}</td><td class="r n">${a}-${b}-${c}-${d}</td><td class="r n">${pct(a/n,0)}</td><td class="r n">${pct(r3,0)}</td><td><div class="sb"><span style="width:${r3*100}%"></span></div></td></tr>`}).join('')}</tbody></table></div>
  ${ov.n?`<p class="note" style="margin-top:12px">人気より上の着順に来たレース ${ov.over}回／人気より下 ${ov.under}回（人気と着順が分かる${ov.n}走）</p>`:''}`}
 if(dTab==='vs'){const m=(R.h2h?.meets||[]).filter(x=>x.res.some(([n])=>n===h.num));
  const pr=R.h2h?.pairs||{},rows=R.horses.filter(o=>o.num!==h.num).map(o=>{const a=Math.min(h.num,o.num),b=Math.max(h.num,o.num),v=pr[a+'-'+b];if(!v)return null;const[w,l]=h.num===a?v:[v[1],v[0]];return{o,w,l}}).filter(Boolean);
  return rows.length?`<div class="tbl-scroll"><table class="mini"><thead><tr><th>相手</th><th class="r">${esc(h.name)}が先着</th><th class="r">相手が先着</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${gateB(x.o,1)} ${esc(x.o.name)}</td><td class="r n">${x.w}</td><td class="r n">${x.l}</td></tr>`).join('')}</tbody></table></div>
  <h4 style="margin:18px 0 6px">対戦したレース</h4><table class="mini h2h"><tbody>${m.map(x=>`<tr><td class="n">${ymd(x.date)}</td><td>${esc(x.venue)} ${esc(x.race)}</td><td><div class="fin">${x.res.map(([n,r])=>{const o=byNum(n);return o?`<span class="${n===h.num?'me':''}">${gateB(o,1)}<small>${r}着</small></span>`:''}).join('')}</div></td></tr>`).join('')}</tbody></table>`:'<p class="note">今回の出走馬と同じレースに出た記録はありません。</p>'}
 if(dTab==='why')return detailInner(h);
 if(dTab==='all'){const c=h.career||[];return `<p class="note">JRA公式の全戦績（${c.length}走）。</p><div class="tbl-scroll"><table class="mini stack"><thead><tr><th>日付</th><th>場</th><th>レース</th><th>コース</th><th>馬場</th><th class="r">頭数</th><th class="r">人気</th><th class="r">着順</th><th>騎手</th><th class="r">斤量</th><th class="r">馬体重</th><th class="r">タイム</th></tr></thead><tbody>${c.map(x=>`<tr><td class="n">${ymd(x.d)}</td><td>${esc(x.v)}</td><td>${esc(x.r)}${x.g&&/G/.test(x.g)?` <span class="gr">${esc(x.g)}</span>`:''}</td><td>${esc(x.s||'')}${x.di||''}</td><td>${esc(x.c||'')}</td><td class="r n">${x.n??''}</td><td class="r n">${x.po??''}</td><td class="r">${x.rk!=null?`<b class="rk ${x.rk<=3?'t3':''}">${x.rk}</b>`:esc(x.rr||'')}</td><td>${esc(x.j||'')}</td><td class="r n">${x.k?f1(x.k):''}</td><td class="r n">${x.bw??''}</td><td class="r n">${x.t?(Math.floor(x.t/60)?Math.floor(x.t/60)+':'+(x.t%60).toFixed(1).padStart(4,'0'):x.t.toFixed(1)):''}</td></tr>`).join('')}</tbody></table></div>`}
 return ''}
function drawPos(h,f){
 const s=f.querySelector('svg'),W_=f.clientWidth,H_=f.clientHeight,rs=(h.runs||[]).filter(x=>x.pos_first!=null).slice().reverse();
 if(!rs.length){s.innerHTML=`<text x="10" y="30" fill="var(--sub)" font-size="13">通過順の記録がありません</text>`;return}
 const L=48,Rr=34,T=20,B=H_-56,xs=i=>rs.length===1?(L+W_-Rr)/2:L+(W_-L-Rr)*i/(rs.length-1),ys=v=>T+(B-T)*v;
 let g=`<line x1="${L}" x2="${W_-Rr}" y1="${ys(0)}" y2="${ys(0)}" stroke="var(--rule)"/><line x1="${L}" x2="${W_-Rr}" y1="${ys(.5)}" y2="${ys(.5)}" stroke="var(--rule)" stroke-dasharray="2 4"/><line x1="${L}" x2="${W_-Rr}" y1="${ys(1)}" y2="${ys(1)}" stroke="var(--rule)"/>
 <text x="4" y="${ys(0)+4}" font-size="11" fill="var(--sub)">先頭</text><text x="4" y="${ys(1)+4}" font-size="11" fill="var(--sub)">最後方</text>`;
 g+=`<polyline fill="none" stroke="var(--sub)" stroke-width="1.5" stroke-dasharray="4 4" points="${rs.map((x,i)=>xs(i)+','+ys(x.pos_first)).join(' ')}"/>`;
 g+=`<polyline fill="none" stroke="var(--strong)" stroke-width="2" points="${rs.map((x,i)=>xs(i)+','+ys(x.pos_last)).join(' ')}"/>`;
 rs.forEach((x,i)=>{const t3=x.rank&&x.rank<=3;g+=`<circle cx="${xs(i)}" cy="${ys(x.pos_first)}" r="3" fill="var(--sub)"/><circle cx="${xs(i)}" cy="${ys(x.pos_last)}" r="7" fill="${t3?'var(--strong)':'var(--bg)'}" stroke="var(--strong)" stroke-width="1.6"><title>${ymd(x.date)} ${esc(x.race)} ${x.rank??''}着 通過${esc(x.passage)}</title></circle>
  <text x="${xs(i)}" y="${B+20}" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">${x.rank??esc(x.rank_raw||'')}着</text>
  <text x="${xs(i)}" y="${B+36}" text-anchor="middle" font-size="11" fill="var(--sub)">${W_<480?'':ymd(x.date).slice(3)+' '}${x.l3f_rank?'上'+x.l3f_rank:''}</text>`});
 s.innerHTML=g}

function detailInner(h){return detail(h,true)}
function detail(h,inner){
 const fac=(xs)=>xs&&xs.length?`<ul class="fac">${xs.map(([v,l])=>`<li><b class="n">${v>0?'+':''}${f1(v)}</b><span>${esc(l)}</span></li>`).join('')}</ul>`:'<p class="note">目立つ要因はありません</p>';
 const st=h.st||{};
 const body=`<div class="detg">
 <div><h4>${icon('plus')}勝率を上げた要因<small style="font-weight:400;color:var(--sub)">（影響の目安、ポイント）</small></h4>${fac(h.plus)}</div>
 <div><h4>${icon('minus')}勝率を下げた要因</h4>${fac(h.minus)}</div>
 <div><h4>${icon('info')}このコースでの数字（重賞）</h4><ul class="fac">
  <li><b class="n">${st.jock?f2(st.jock[2]):'–'}</b><span>騎手 ${esc(h.jockey)}：${st.jock?`${st.jock[0]}騎乗 3着内${st.jock[1]}回`:'騎乗なし'}</span></li>
  <li><b class="n">${st.sire?f2(st.sire[2]):'–'}</b><span>父 ${esc(h.sire||'')}：${st.sire?`${st.sire[0]}頭 3着内${st.sire[1]}回`:'出走なし'}</span></li>
  <li><b class="n">${st.gate!=null?f2(st.gate):'–'}</b><span>枠の位置（内・中・外）の指数</span></li>
  <li><b class="n">${st.style!=null?f2(st.style):'–'}</b><span>脚質「${esc(STYLE[h.style]??'不明')}」の指数</span></li></ul>
  <p class="note" style="margin-top:6px">母の父 ${esc(h.bms||'–')}／調教師 ${esc(h.trainer||'–')}</p></div>
 </div>`;
 return body;
}

/* ---- レースの見立て（堅め・標準・荒れそう） ---- */
const VOLD={hard:{lab:'堅め',lv:1,adv:'人気の馬で決まりやすい形です。3連複・馬連も狙いやすいレースです。',fav3:'70%',pay:'4,110円'},
 mid:{lab:'標準',lv:2,adv:'ふつうの形です。ワイドや単勝・複勝を中心にするのがおすすめです。',fav3:'59%',pay:'9,630円'},
 rough:{lab:'荒れそう',lv:3,adv:'荒れやすい形です。3連複・3連単は当たりにくいので、ワイド3点にするか、見送りをおすすめします。',fav3:'47%',pay:'13,490円'}};
function volBox(r){const d=VOLD[r.vol.cat];const b=W.vol_bt?.by_kind;const hr=k=>b?.[k]?.[r.vol.cat]?Math.round(b[k][r.vol.cat].hit_rate*100)+'%':'–';
 return `<div class="vol" aria-label="レースの見立て"><div class="lv"><i>${[1,2,3].map(x=>`<b class="${x<=d.lv?'on':''}"></b>`).join('')}</i>${d.lab}</div><p>${d.adv}</p>
 <small>総合勝率の上位3頭の合計（${pct(r.vol.top3,0)}）で分けています。${r.light?'':`過去の重賞でこのタイプのレースは、勝率1位の馬が3着以内に入ったのが${d.fav3}、3連複の配当の中央値が${d.pay}でした。おすすめの買い方の的中率（2024年〜）：ワイド3点 ${hr('wide3')}、3連複10点 ${hr('trio10')}、馬連3点 ${hr('quin3')}。`}</small></div>`}
/* ---- これまでの成績 ---- */
let recF='g';
function renderRecord(){
 const all=W.record.races,isG=x=>/G/.test(x.grade||''),hasG=all.some(isG),hasL=all.some(x=>!isG(x));if(!hasG)recF='all';
 const rsF=recF==='g'?all.filter(isG):all,days=[...new Set(rsF.map(x=>x.date))].sort().reverse();if(recD&&!days.includes(recD))recD='';
 const rs=recD?rsF.filter(x=>x.date===recD):rsF,KL=Object.fromEntries([...KINDS.map(([k,l])=>[k,l.replace('<wbr>','')]),['trio_ana','旧・穴狙い3連複']]);
 const agg={};rs.forEach(x=>Object.entries(x.kinds).forEach(([k,[i,r]])=>{const a=agg[k]??={n:0,hit:0,inv:0,ret:0};if(i>0){a.n++;a.inv+=i;a.ret+=r;if(r>0)a.hit++}}));
 const hon=rs.filter(x=>x.honmei.rank!=null),w=hon.filter(x=>x.honmei.rank===1).length,t3=hon.filter(x=>x.honmei.rank<=3).length;
 const byv={};rs.forEach(x=>{const a=byv[x.vol]??={n:0,t3:0,trio:0};a.n++;if(x.honmei.rank&&x.honmei.rank<=3)a.t3++;if(x.kinds.trio10?.[1]>0)a.trio++});
 const yen2=v=>v.toLocaleString()+'円';
 $('#main').innerHTML=`<div class="head"><h1>${recD?esc(dlab(recD))+'の成績':'これまでの成績'}</h1><div class="facts"><span><small>対象</small>${esc(rs[0].date.slice(0,4)+'/'+rs[0].date.slice(4,6)*1+'/'+rs[0].date.slice(6)*1)}〜${esc(rs.at(-1).date.slice(4,6)*1+'/'+rs.at(-1).date.slice(6)*1)}</span><span><small>レース数</small><span class="n">${rs.length}</span></span></div>
 <div class="recctl">${hasG&&hasL?`<div class="tog recf" role="group" aria-label="対象"><button data-rf="g" aria-pressed="${recF==='g'}">重賞</button><button data-rf="all" aria-pressed="${recF==='all'}">全レース</button></div>`:''}
 <label class="recday"><span>期間</span><select id="recday"><option value="">これまでの合計</option>${days.map(d=>`<option value="${d}"${d===recD?' selected':''}>${dlab(d)}</option>`).join('')}</select></label></div>
 <p class="note">サイトに出した予想（発走前の最後のオッズでの総合勝率）を、実際の結果と払戻で答え合わせした仮想の成績です。実際の馬券は買っていません。レースの数がまだ少ないうちは、運による上下がとても大きいことに注意してください。</p></div>
 <section><h3>${icon('rec')}勝率1位（◎）の成績</h3><div class="facts"><span><small>1着</small><span class="n">${w}/${hon.length}</span>（${pct(w/Math.max(hon.length,1),0)}）</span><span><small>3着以内</small><span class="n">${t3}/${hon.length}</span>（${pct(t3/Math.max(hon.length,1),0)}）</span></div>
 <p class="note">参考：過去の検証での目安は、重賞で1着が約28%・3着以内が約59%、全レースで1着が約33%・3着以内が約66%です。</p></section>
 <section><h3>${icon('calc')}おすすめの買い方の成績（1レース1,000円、3連単30点は3,000円、2軸3連単流しは2,000円）</h3><div class="tbl-scroll"><table class="mini recsum"><thead><tr><th>買い方</th><th class="r">レース</th><th class="r">的中</th><th class="r">的中率</th><th class="r">購入</th><th class="r">払戻</th><th class="r">回収率</th><th class="r">過去の検証の的中率</th></tr></thead><tbody>
 ${REC_ORDER.filter(k=>agg[k]).map(k=>{const a=agg[k];return `<tr><td>${KL[k]}</td><td class="r n">${a.n}</td><td class="r n">${a.hit}</td><td class="r n"><b>${pct(a.hit/Math.max(a.n,1),0)}</b></td><td class="r n">${yen2(a.inv)}</td><td class="r n">${yen2(a.ret)}</td><td class="r n"><b>${pct(a.ret/Math.max(a.inv,1),0)}</b></td><td class="r n">${W.plan_bt2?.[k]?pct(W.plan_bt2[k].hit_rate,0):'–'}</td></tr>`}).join('')}</tbody></table></div>
 <p class="note">「レース」は買い目を出したレースの数です（配当が低すぎて見送ったレースは入れていません）。</p></section>
 ${recD?'':`<section><h3>${icon('hist')}日ごとの成績</h3><div class="tbl-scroll"><table class="mini recsum byday"><thead><tr><th>日付</th><th class="r">レース</th><th class="r">◎1着</th>${REC_ORDER.map(k=>`<th class="r">${KL[k].replace('フォーメーション','F')}</th>`).join('')}</tr></thead><tbody>
 ${days.map(d=>{const xs=rsF.filter(x=>x.date===d),h=xs.filter(x=>x.honmei.rank!=null),hw=h.filter(x=>x.honmei.rank===1).length;
  return `<tr><td><button class="dlink" data-day="${d}">${dlab(d)}</button></td><td class="r n">${xs.length}</td><td class="r n">${hw}/${h.length}</td>${REC_ORDER.map(k=>{let n=0,hit=0,inv=0,ret=0;xs.forEach(x=>{const v=x.kinds[k];if(v&&v[0]>0){n++;inv+=v[0];ret+=v[1];if(v[1]>0)hit++}});
   return `<td class="r n">${n?`<b class="${ret>=inv?'ok':''}">${pct(ret/inv,0)}</b><br><small>${hit}/${n}的中</small>`:'–'}</td>`}).join('')}</tr>`}).join('')}</tbody></table></div>
 <p class="note">上の数字は回収率、下は的中したレース数／買ったレース数です。日付を押すと、その日だけの成績を表示します。</p></section>`}
 <section><h3>${icon('gate')}レースの見立てごと</h3><div class="tbl-scroll"><table class="mini"><thead><tr><th>見立て</th><th class="r">レース</th><th class="r">◎が3着以内</th><th class="r">3連複10点の的中</th></tr></thead><tbody>${['hard','mid','rough'].filter(v=>byv[v]).map(v=>`<tr><td>${VOLD[v].lab}</td><td class="r n">${byv[v].n}</td><td class="r n">${byv[v].t3}</td><td class="r n">${byv[v].trio}</td></tr>`).join('')}</tbody></table></div></section>
 <section><h3>${icon('list')}レースごとの結果</h3><div class="tbl-scroll"><table class="mini recsum"><thead><tr><th>日付</th><th>レース</th><th>見立て</th><th>◎</th><th>1〜3着（人気）</th><th class="r">3連複</th>${REC_ORDER.map(k=>`<th class="r">${KL[k].replace('フォーメーション','F')}</th>`).join('')}</tr></thead><tbody>
 ${[...rs].reverse().map(x=>`<tr><td class="n">${esc(x.date.slice(4,6)*1+'/'+x.date.slice(6)*1)}</td><td>${esc(x.name)} <span class="gr ${esc(x.grade)}">${esc(x.grade)}</span>${x.ai_only?'<br><small class="ng">AI勝率だけの予想</small>':''}</td><td>${esc(VOLD[x.vol]?.lab||'–')}</td><td>${esc(x.honmei.num)} ${esc(x.honmei.name)} <b>${x.honmei.rank??'–'}着</b></td><td>${x.top3.map(t=>`${t[0]} ${esc(t[1])}（${t[2]}）`).join('<br>')}</td><td class="r n">${yen2(x.trio_pay)}</td>${REC_ORDER.map(k=>{const v=x.kinds[k];return `<td class="r n">${!v||!v[0]?'<span class="ng">見送り</span>':v[1]>0?`<span class="ok">+${(v[1]-v[0]).toLocaleString()}</span>`:'<span class="ng">はずれ</span>'}</td>`}).join('')}</tr>`).join('')}</tbody></table></div></section>`;
 $('#main').querySelectorAll('[data-rf]').forEach(b=>b.onclick=()=>{recF=b.dataset.rf;renderRecord()});
 const sel=$('#recday');if(sel)sel.onchange=()=>{recD=sel.value;renderRecord();$('#recday')?.focus()};
 $('#main').querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{recD=b.dataset.day;renderRecord();window.scrollTo({top:0})});
}
let recD='';const dlab=d=>`${d.slice(4,6)*1}/${d.slice(6)*1}（${'日月火水木金土'[new Date(+d.slice(0,4),d.slice(4,6)-1,+d.slice(6)).getDay()]}）`;
const REC_ORDER=['tanpuku','wide3','wide6','quin3','trio10','trioform','trif30','trio2ax','trif2ax','trio_ph','trio_ana','trif_ana'];
/* ---- レース結果 ---- */
function payOf(t,ks){const P=R.result.pay[t];if(!P)return 0;const nums=ks.map(i=>R.horses[i]?.num);const key=ORD(t)?nums.join('-'):[...nums].sort((a,b)=>a-b).join('-');
 const m=P.find(([n])=>(ORD(t)?n.join('-'):[...n].sort((a,b)=>a-b).join('-'))===key);return m?m[1]:0}
function renderResult(){
 const res=R.result,hs=R.horses,byNum={};hs.forEach((h,i)=>byNum[h.num]=i);
 const ai=[...hs.keys()].sort((a,b)=>hs[b].p-hs[a].p),air={};ai.forEach((i,k)=>air[i]=k+1);
 const t0=res.order[0]?.time,ft=t=>t==null?'–':`${Math.floor(t/60)}:${(t%60).toFixed(1).padStart(4,'0')}`;
 const rows=res.order.map(x=>{const i=byNum[x.num],h=hs[i];return `<tr class="${x.rank&&x.rank<=3?'t3':''}"><td>${rk(x)}</td><td>${h?gateB(h,1):esc(x.num)}</td><td>${esc(x.name)}</td><td class="r n">${x.pop??'–'}</td><td class="r n">${h?`${h.mark?esc(h.mark)+' ':''}${air[i]}位`:'–'}</td><td class="r n">${x.rank===1?ft(x.time):esc(x.margin||'')}</td><td class="r n">${f1(x.l3f)}</td><td class="n">${esc(x.passage||'')}</td></tr>`}).join('');
 const PAYN=[['win','単勝'],['place','複勝'],['wakuren','枠連'],['quin','馬連'],['wide','ワイド'],['exacta','馬単'],['trio','3連複'],['trif','3連単']];
 const pays=PAYN.filter(([k])=>res.pay[k]).map(([k,l])=>res.pay[k].map(([n,y],j)=>`<dt>${j?'':l}</dt><dd class="n">${n.join(ORD(k)?'→':'-')}</dd><dd class="y">${y.toLocaleString()}円</dd>`).join('')).join('');
 const B=1000;let sumI=0,sumR=0;
 const prow=KINDS.map(([k,l])=>{const pl=k==='trif30'?buildPlan(k,3000,true):buildPlan(k,B),inv=pl.bets.reduce((a,b)=>a+b.amt,0);
  const hit=pl.bets.filter(b=>payOf(b.t,String(b.k).split(/[->]/).map(Number))>0),ret=hit.reduce((a,b)=>a+b.amt/100*payOf(b.t,String(b.k).split(/[->]/).map(Number)),0);
  sumI+=inv;sumR+=ret;
  return `<tr><td>${l.replace('<wbr>','')}</td><td>${inv?`<span class="hitb ${ret>0?'on':''}">${ret>0?'的中':'はずれ'}</span>`:'<span class="note" style="margin:0">見送り</span>'}</td><td class="r n">${inv?inv.toLocaleString():'–'}</td><td class="r n">${inv?Math.round(ret).toLocaleString():'–'}</td><td class="r n"><b>${inv?((ret-inv>=0?'+':'')+Math.round(ret-inv).toLocaleString()):'–'}</b></td></tr>`}).join('');
 $('#s-result').innerHTML=`<h3>${icon('done')}レース結果</h3>
 <p class="lead">JRA公式の結果です（${esc(res.fetched)}取得）。${res.cond?`馬場は${esc(res.cond)}、`:''}${res.pace?`ペースは${{H:'ハイ',M:'ミドル',S:'スロー'}[res.pace]}でした。`:''}予想順位は、発走前の勝率（総合勝率）の順位です。</p>
 <div class="rs-grid"><div><h4>着順</h4><div class="tbl-scroll"><table class="mini rs"><thead><tr><th>着</th><th>馬番</th><th>馬名</th><th class="r">人気</th><th class="r">予想順位</th><th class="r">タイム・着差</th><th class="r">上がり</th><th>通過</th></tr></thead><tbody>${rows}</tbody></table></div></div>
 <div><h4>払戻金（100円あたり）</h4><dl class="pays">${pays}</dl></div></div>
 <h4 style="margin-top:20px">おすすめの買い方の結果（1レース1,000円。3連単フォーメーション30点は、30点すべてを100円ずつ買った3,000円で計算）</h4>
 <div class="tbl-scroll"><table class="mini"><thead><tr><th>買い方</th><th>結果</th><th class="r">購入</th><th class="r">払戻</th><th class="r">収支</th></tr></thead><tbody>${prow}</tbody></table></div>
 <p class="note">発走前の最後のオッズで組んだおすすめの買い目を、実際の払戻で計算した仮想の結果です。実際の馬券は買っていません。</p>`;
}
/* ---- おすすめの買い方（当たりやすさ重視＋少しだけ穴馬） ---- */
const HOLEK=new Set(['trio_ph','wide6','tanpuku','trio10','trioform','trif30','trio2ax','trif2ax','trio_ana','trif_ana']);
const AX2K=new Set(['trio2ax','trif2ax']),AX2_TH=0.35,ANAK=new Set(['trio_ana','trif_ana']),FLATK=new Set([...AX2K,...ANAK,'wide6','trio_ph']);
function anaOk(){const hs=R.horses;return hs.length>=10&&hs.every(h=>h.q_mkt>0)}  // 自信の2頭：AIが2頭そろって3着以内に来る確率35%以上（およそ7レースに1レース）
function ax2ok(){const hs=R.horses;if(!R._P||hs.length<4)return false;const s=[...hs.keys()].sort((x,y)=>R._P.win[y]-R._P.win[x]);return pOf('wide',uk([s[0],s[1]]))>=AX2_TH}
const KINDS=[['tanpuku','単勝・複勝'],['wide3','ワイド3点'],['wide6','ワイド流し<wbr>6点'],['trio10','3連複10点'],['trioform','3連複フォーメ<wbr>ーション9点'],['quin3','馬連3点'],['exacta5','馬単5点'],['trif30','3連単フォーメ<wbr>ーション30点'],['trio2ax','2軸3連複流し<wbr>10点'],['trif2ax','2軸3連単流し<wbr>20点'],['trio_ph','人気2頭＋穴1頭<wbr>3連複10点'],['trif_ana','穴狙い3連単<wbr>10点']];
const KINDD={wide6:'軸（ふつうは◎）から、3着以内の確率が高い順に6頭へのワイド流し（6点・各100円＝600円）。◎が3着以内に入り、相手のどれかも3着以内なら当たり。2024年〜の約1万レースで試した実績：的中率64%、回収率80%（年ごとにほぼ同じ）。自信度Aのレースでは的中率80%。',tanpuku:'軸1頭の単勝と、穴馬（☆）の複勝。☆は6番人気以下でAIが3着以内に来る確率がいちばん高いと見た馬で、その確率が高いレース（およそ4レースに1レース）だけに付きます。☆がいないレースは軸の複勝です。',wide3:'軸から相手3頭へのワイド（1頭軸流し）。軸が3着以内で、相手のどれかも3着以内なら当たり。',quin3:'軸から相手3頭への馬連（1頭軸流し）。軸と相手で1・2着。',exacta5:'軸を1着に固定し、2着に相手5頭（1着固定流し）。',trio10:'軸から相手5頭への3連複（1頭軸流し・10点）。相手は当たりやすい4頭と、穴を1頭。穴は☆（6番人気以下で3着以内に来る確率がいちばん高い馬）です。☆がいないレースは、人気のわりにAIの評価が高い馬を入れます。',trioform:'3連複フォーメーション（1列目：軸、2列目：相手3頭、3列目：相手4頭＋穴1頭、9点）。穴は☆（6番人気以下で3着以内に来る確率がいちばん高い馬）です。',trif30:'3連単フォーメーション（1着2頭×2着4頭×3着7頭、30点）。☆がいるレースは、3着の列の最後を☆にします。当たりにくい券種なので、予算に余裕があるときだけにしてください。',trio2ax:'自信の2頭（総合勝率の1位と2位）を軸に、相手10頭への3連複流し（10点・各100円＝1,000円）。2頭がそろって3着以内に来る確率が35%以上のレース（およそ7レースに1レース）だけに出します。相手は3着以内の確率が高い順の10頭で、☆がいれば必ず入れます。2025年〜の約940レースで試した実績：的中率47%、回収率78%（平均配当約1,200円）。',trif2ax:'自信の2頭を1着・2着に（どちらが1着でも当たり）、3着に相手10頭の3連単流し（20点・各100円＝2,000円）。出すレースと相手は2軸3連複流しと同じです。2025年〜の約940レースで試した実績：的中率24%、回収率85%（平均配当約5,000円）。',trio_ph:'3連複の決着でいちばん多い「人気馬2頭＋穴1頭」を狙う買い方（10点・各100円＝1,000円）。穴は4番人気以下の中から、1着ではなく3着以内に来る確率が高い順に選びます。人気上位のオッズの断層（次の人気のオッズが2倍以上に離れる所）で形を変えます。1番人気の次に断層があるとき（1強）は、1番人気を軸に2・3番人気と穴3頭へ。2番人気の次にあるとき（2強）は、1・2番人気を軸に3番人気と穴5頭へ流し、1・2番人気と穴2頭の組も足します。それ以外は、1〜3番人気から2頭×穴3頭の9点と、1〜3番人気の3頭の1点です。オッズ発売前は予想オッズで判断します。基本の形（1〜3番人気から2頭×穴3頭）は、2024年〜の約1万レースで的中率約39%、回収率75〜79%でした。断層で形を変える部分は、過去の単勝オッズがないため、まだ検証できていません（記録して確かめます）。',trio_ana:'万馬券を狙う3連複（10点・各100円＝1,000円）。人気から見た配当が5,000円〜10万円になる組み合わせのうち、AIだけの見立てが人気より高く評価しているものを10点選びます。オッズ発売後のレースだけに出します。2025年〜の約6,000レースで試した実績：的中率6%、回収率71%（前半70%・後半71%）、当たったときの平均配当約1.1万円、万馬券の的中は約45レースに1回。外れが続くことを前提にした買い方です。',trif_ana:'高配当を狙う3連単（10点・各100円＝1,000円）。人気から見た配当が1万〜50万円になる組み合わせのうち、AIだけの見立てが人気より高いものを10点選びます。2025年〜の約6,000レースで試した実績：的中率3%、回収率73%（前半68%・後半76%）、当たったときの平均配当約2.5万円。'};
function pickPlan(){
 const hs=R.horses,p=R._P.win,pl=R._P.place,mk=R._M.win;
 const order=[...hs.keys()].sort((a,b)=>p[b]-p[a]),rank={};order.forEach((i,k)=>rank[i]=k);
 const axis=order.slice(0,3).reduce((a,b)=>pl[b]>pl[a]?b:a);
 const anas=[...hs.keys()].filter(i=>rank[i]>=5&&pl[i]>=0.12&&p[i]/mk[i]>1.05).sort((a,b)=>p[b]/mk[b]-p[a]/mk[a]);
 return{axis,anas}}
function allocate(odds,budget,margin,prio){
 let idx=odds.map((_,i)=>i);
 while(idx.length){
  const s={};idx.forEach(i=>s[i]=100);let ch=true,S=0;
  for(let it=0;it<200&&ch;it++){S=idx.reduce((a,i)=>a+s[i],0);ch=false;
   for(const i of idx){const need=Math.ceil(S/(odds[i]*margin[i])/100)*100;if(need>s[i]){s[i]=need;ch=true}}
   if(idx.reduce((a,i)=>a+s[i],0)>budget)break}
  S=idx.reduce((a,i)=>a+s[i],0);
  if(!ch&&S<=budget){const f=budget/S,t={};idx.forEach(i=>t[i]=Math.floor(s[i]*f/100)*100);const T=idx.reduce((a,i)=>a+t[i],0);const ok=idx.every(i=>t[i]*odds[i]*margin[i]>=T);return odds.map((_,i)=>((ok?t:s)[i]||0))}
  const drop=idx.reduce((a,b)=>((prio?prio[b]:0)<(prio?prio[a]:0)||((prio?prio[b]:0)===(prio?prio[a]:0)&&odds[b]<odds[a]))?b:a);
  idx=idx.filter(i=>i!==drop)}
 return odds.map(()=>0)}
const MARGIN=src=>src==='実'?0.95:0.8;
const uk=a=>[...a].sort((x,y)=>x-y).join('-'),ok_=a=>a.join('>');
function buildPlan(kind,budget,flat){
 const{axis:a,anas}=pickPlan(),hs=R.horses,others=[...hs.keys()].filter(i=>i!==a),ana=anas[0],hi=hs.findIndex(h=>R.hole_num!=null&&h.num===R.hole_num),hole=hi>=0&&hi!==a?hi:null;
 const by=f=>[...others].sort((x,y)=>f(y)-f(x));
 const withAna=ps=>ps.slice(0,4).concat([ana!=null&&!ps.slice(0,4).includes(ana)?ana:ps[4]]);
 let bets=[],rows=null,uana=null,rlab=null,gapNote='';
 if(kind==='tanpuku'){bets=[['win',String(a)],['place',String(hole??a)]];if(hole!=null)uana=hole}
 else if(kind==='wide3'||kind==='quin3'){const t=kind.slice(0,-1);by(j=>pOf(t,uk([a,j]))).slice(0,3).forEach(j=>bets.push([t,uk([a,j])]))}
 else if(kind==='exacta5'){by(j=>pOf('exacta',ok_([a,j]))).slice(0,5).forEach(j=>bets.push(['exacta',ok_([a,j])]))}
 else if(kind==='trio10'){const ps=by(j=>pOf('wide',uk([a,j]))),mk=R._M.win,mr=[...hs.keys()].sort((x,y)=>mk[y]-mk[x]),mrank={};mr.forEach((i,k)=>mrank[i]=k);const cand=others.filter(i=>!ps.slice(0,4).includes(i)&&mrank[i]>=5);uana=hole!=null&&!ps.slice(0,4).includes(hole)?hole:cand.length?cand.reduce((x,y)=>R._P.place[y]>R._P.place[x]?y:x):ps[4];const sel=ps.slice(0,4).concat([uana]);for(let x=0;x<5;x++)for(let y=x+1;y<5;y++)bets.push(['trio',uk([a,sel[x],sel[y]])])}
 else if(kind==='trioform'){const ps=by(j=>pOf('wide',uk([a,j]))),mk=R._M.win,mr=[...hs.keys()].sort((x,y)=>mk[y]-mk[x]),mrank={};mr.forEach((i,k)=>mrank[i]=k);const cand=others.filter(i=>!ps.slice(0,4).includes(i)&&mrank[i]>=5);uana=hole!=null&&!ps.slice(0,4).includes(hole)?hole:cand.length?cand.reduce((x,y)=>R._P.place[y]>R._P.place[x]?y:x):ps[4];
  const B=ps.slice(0,3),C=ps.slice(0,4).concat([uana]);rows=[[a],B,C];const ks=new Set();for(const y of B)for(const z of C){if(y!==z)ks.add(uk([a,y,z]))}[...ks].forEach(k=>bets.push(['trio',k]))}
 else if(kind==='trio2ax'||kind==='trif2ax'){const s=[...hs.keys()].sort((x,y)=>R._P.win[y]-R._P.win[x]),A=s[0],B=s[1];
  if(pOf('wide',uk([A,B]))>=AX2_TH){let ps=[...hs.keys()].filter(i=>i!==A&&i!==B).sort((x,y)=>R._P.place[y]-R._P.place[x]).slice(0,10);
   if(hole!=null&&hole!==A&&hole!==B&&!ps.includes(hole))ps=ps.slice(0,-1).concat([hole]);if(hole!=null&&ps.includes(hole))uana=hole;
   rows=kind==='trio2ax'?[[A],[B],ps]:[[A,B],[A,B],ps];
   for(const z of ps){if(kind==='trio2ax')bets.push(['trio',uk([A,B,z])]);else{bets.push(['trif',ok_([A,B,z])]);bets.push(['trif',ok_([B,A,z])])}}}}
 else if(kind==='wide6'){[...hs.keys()].filter(i=>i!==a).sort((x,y)=>R._P.place[y]-R._P.place[x]).slice(0,6).forEach(z=>bets.push(['wide',uk([a,z])]))}
 else if(kind==='trio_ph'){if(hs.length>=6){const od=hs.map(h=>+oddsOf(h)||999),mr=[...hs.keys()].sort((x,y)=>od[x]-od[y]),F=mr.slice(0,3),p3=i=>hs[i].p3??R._P.place[i],H=mr.slice(3).sort((x,y)=>p3(y)-p3(x));let g=null;for(let j=0;j<3;j++)if(od[mr[j+1]]/od[mr[j]]>=2){g=j+1;break}
  const T=[];if(g===1){for(const s of F.slice(1))for(const h of H.slice(0,3))T.push([F[0],s,h]);T.push(F);for(let x=0;x<3;x++)for(let y=x+1;y<3;y++)T.push([F[0],H[x],H[y]]);rows=[[F[0]],F.slice(1),H.slice(0,3)];rlab=['1強（軸）','相手','穴']}
  else if(g===2){for(const x of [F[2],...H.slice(0,5)])T.push([F[0],F[1],x]);for(const f of F.slice(0,2))for(const h of H.slice(1,3))T.push([f,H[0],h]);rows=[F.slice(0,2),[F[2],...H.slice(0,5)],H.slice(0,3)];rlab=['2強（軸）','相手','穴2頭の組']}
  else{for(let x=0;x<3;x++)for(let y=x+1;y<3;y++)for(const h of H.slice(0,3))T.push([F[x],F[y],h]);T.push(F);rows=[F,F,H.slice(0,3)];rlab=['人気馬','人気馬','穴']}
  T.forEach(t=>bets.push(['trio',uk(t)]));gapNote=g?`オッズの断層：${g}番人気（${f1(od[mr[g-1]])}倍）と${g+1}番人気（${f1(od[mr[g]])}倍）の間`:'人気上位にオッズの断層なし'}}
 else if(kind==='trio_ana'||kind==='trif_ana'){if(anaOk()){R._A=R._A||probs(hs.map(h=>h.p_ai??h.p));R._Q=R._Q||probs(hs.map(h=>h.q_mkt));const t=kind==='trio_ana'?'trio':'trif',mino=t==='trio'?50:100,maxo=t==='trio'?1000:5000,rate=t==='trio'?0.75:0.725;
  [...R._Q[t]].filter(([k,v])=>v>0&&rate/v>=mino&&rate/v<=maxo).map(([k,v])=>[k,(R._A[t].get(k)||0)**2/v]).sort((x,y)=>y[1]-x[1]).slice(0,10).forEach(([k])=>bets.push([t,k]))}}
 else if(kind==='trif30'){const ps=by(j=>pOf('wide',uk([a,j])));const s1=[a,ps[0]],s2=[a,ps[0],ps[1],ps[2]];let s3=[a,...ps.slice(0,6)];if(hole!=null&&!s3.includes(hole)){s3=s3.slice(0,-1).concat([hole]);uana=hole}
  rows=[s1,s2,s3];for(const x of s1)for(const y of s2){if(y===x)continue;for(const z of s3){if(z===x||z===y)continue;bets.push(['trif',ok_([x,y,z])])}}}
 const od=bets.map(([t,k])=>oddsFor(t,k)),pr=kind==='tanpuku'?[1,2]:bets.map(([t,k])=>pOf(t,k));
 const amt=(flat||FLATK.has(kind))?bets.map(()=>100):allocate(od.map(o=>o.o),budget,od.map(o=>MARGIN(o.src)),pr);  // flat: 全部の組み合わせを100円ずつ（結果の計算用）
 const kept=bets.map(([t,k],i)=>({t,k,amt:amt[i],o:od[i].o,src:od[i].src,ana:uana!=null&&String(k).split(/[->]/).map(Number).includes(uana)})).filter(x=>x.amt>0);
 return{axis:a,ana,uana,bets:kept,all:bets.length,rows,rlab,gapNote}}
function hitOf(x,top){const ks=String(x.k).split(/[->]/).map(Number);const[a,b,c]=top;
 switch(x.t){case'win':return ks[0]===a;case'place':return top.includes(ks[0]);case'wide':return ks.every(k=>top.includes(k));case'quin':return ks.every(k=>k===a||k===b);
  case'exacta':return ks[0]===a&&ks[1]===b;case'trio':return ks.every(k=>top.includes(k));case'trif':return ks[0]===a&&ks[1]===b&&ks[2]===c}return false}
function simPlan(bets,N=20000){
 const p=norm(R.horses.map(h=>h.p)),q2=norm(p.map(x=>x**0.81)),q3=norm(p.map(x=>x**0.65)),n=p.length;
 const draw=(w,ex)=>{let s=0;for(let i=0;i<n;i++)if(!ex.includes(i))s+=w[i];let r=Math.random()*s;for(let i=0;i<n;i++){if(ex.includes(i))continue;r-=w[i];if(r<=0)return i}return n-1};
 const inv=bets.reduce((s,b)=>s+b.amt,0);let hit=0,ret=0;
 for(let s=0;s<N;s++){const a=draw(p,[]),b=draw(q2,[a]),c=draw(q3,[a,b]);let r=0;bets.forEach(x=>{if(hitOf(x,[a,b,c]))r+=x.amt*x.o});ret+=r;if(r>0)hit++}
 return{hit:inv?hit/N:0,roi:inv?ret/N/inv:0,inv}}
const plus=g=>{const v=Math.floor(g/100)*100;return (v>=0?'+':'')+v.toLocaleString()};
function renderPlanBody(){
 if((AX2K.has(calc.kind)&&!ax2ok())||(ANAK.has(calc.kind)&&!anaOk()))calc.kind='trio10';
 const c=calc,hs=R.horses,pl=buildPlan(c.kind,c.budget),sm=simPlan(pl.bets),bt=R.light||HOLEK.has(c.kind)?null:W.plan_bt2?.[c.kind],tot=pl.bets.reduce((a,b)=>a+b.amt,0);
 const gb=i=>gateB(hs[i],1),nm=x=>`<span class="fin">${String(x.k).split(/[->]/).map(i=>gb(+i)).join(ORD(x.t)?'<span class="arr">→</span>':'')}</span>`;
 const partners=[...new Set(pl.bets.flatMap(x=>String(x.k).split(/[->]/).map(Number)))].filter(i=>i!==pl.axis);
 return `<div class="kinds" role="group" aria-label="おすすめの買い方">${KINDS.map(([k,l])=>{const b=R.light||HOLEK.has(k)?null:W.plan_bt2?.[k],v=!R.light&&!HOLEK.has(k)&&R.vol&&W.vol_bt?.by_kind?.[k]?.[R.vol.cat];if(ANAK.has(k)){const ok=anaOk();return `<button data-k2="${k}" aria-pressed="${c.kind===k}" ${ok?'':'disabled'}>${l}<small class="hr">${ok?`的中 ${k==='trio_ana'?6:3}%・高配当狙い`:'オッズ発売後に表示'}</small></button>`}
 if(AX2K.has(k)){const ok=ax2ok();return `<button data-k2="${k}" aria-pressed="${c.kind===k}" ${ok?'':'disabled'}>${l}<small class="hr">${ok?`自信の2頭あり・的中 ${k==='trio2ax'?47:24}%`:'このレースは対象外'}</small></button>`}return `<button data-k2="${k}" aria-pressed="${c.kind===k}">${l}${v?`<small class="hr">的中 ${Math.round(v.hit_rate*100)}%（${VOLD[R.vol.cat].lab}）</small>`:b?`<small class="hr">的中 ${Math.round(b.hit_rate*100)}%</small>`:(R.light?'':'<small class="hr">実績なし</small>')}</button>`}).join('')}</div>
 <p class="note" style="margin:8px 0 0">${KINDD[c.kind]}</p>
 ${FLATK.has(c.kind)?'':`<label for="bud">1レースの予算</label>`}<div class="row" ${FLATK.has(c.kind)?'style="display:none"':''}><select id="bud" class="sel2">${[1000,2000,3000,5000,10000].map(v=>`<option value="${v}" ${v===c.budget?'selected':''}>${v.toLocaleString()}円</option>`).join('')}</select>${c.kind==='trif30'&&c.budget<3000?'<span class="note" style="margin:0">30点すべて買うには3,000円以上が必要です</span>':''}</div>
 <div class="out">${bt?`<div class="cap">過去の重賞でこの買い方を試した実績（学習に使っていない2025年〜、実際の払戻、1レース${bt.budget.toLocaleString()}円）</div>
 <div class="k2 two"><div><span class="res">${pct(bt.hit_rate,0)}</span><span class="cap">的中率</span></div><div><span class="res sm">${pct(bt.roi,0)}</span><span class="cap">回収率${bt.roi-bt.roi_ex1>0.1?`（最大の払戻1本を除くと${pct(bt.roi_ex1,0)}）`:''}</span></div></div>`:`<div class="cap">${c.kind==='tanpuku'&&W.hole_bt?`穴馬（☆）の複勝の過去の検証（2025年〜の全レース、学習に使っていない期間、${W.hole_bt.n.toLocaleString()}頭）：的中率 <b>${pct(W.hole_bt.place_hit,0)}</b>、回収率 <b>${pct(W.hole_bt.place_roi,0)}</b>。`:FLATK.has(c.kind)?`すべての点を100円ずつ買います（${pl.bets.length}点・${yen(tot)}）。予算の選択は使いません。実際の成績は「これまでの成績」に積み上げます。`:HOLEK.has(c.kind)?'穴馬の選び方を2026年12月に変えたため、この買い方の過去の検証は集計し直しています。実際の成績は「これまでの成績」に積み上げます。':R.light?'重賞以外のレースでの実績は、「これまでの成績」で積み上げています。':'馬単は過去の払戻データがないため、実績はまだありません。'}</div>`}
 ${pl.bets.length?`<p class="cap" style="margin-top:10px">このレースでのAIの見立て：当たる確率 <b>${pct(sm.hit,0)}</b>（AIの見立ては実績より高めに出る傾向があります）</p>`:''}</div>
 ${pl.bets.length?`<div class="axisline">${c.kind==='trio_ph'?(pl.gapNote?`<div><small>${esc(pl.gapNote)}</small></div>`:''):`<div><small>軸</small>${gb(pl.axis)} <b>${esc(hs[pl.axis].name)}</b></div>`}${pl.rows?`<div class="frm">${(c.kind==='trio_ph'?pl.rlab:c.kind==='trioform'?['1列目','2列目','3列目']:['1着','2着','3着']).map((l,i)=>`<div><small>${l}</small><span class="fin">${pl.rows[i].map(gb).join('')}</span></div>`).join('')}</div>`:partners.length?`<div><small>相手</small><span class="fin">${partners.map(gb).join('')}</span></div>`:''}${pl.uana!=null?`<div><small>穴（☆）</small>${gb(pl.uana)} ${esc(hs[pl.uana].name)}</div>`:''}</div>
 <div class="combos all ${pl.bets.length>12?'tall':''}"><table class="pt"><thead><tr><th>${BETN[pl.bets[0].t]&&new Set(pl.bets.map(b=>b.t)).size===1?BETN[pl.bets[0].t]:'買い目'}</th><th class="r">金額</th><th class="r">的中率</th><th class="r">オッズ</th><th class="r">当たった時</th></tr></thead><tbody>
 ${pl.bets.map(b=>`<tr><td>${new Set(pl.bets.map(x=>x.t)).size>1?BETN[b.t]+' ':''}${nm(b)}${b.ana?' <span class="ana">穴</span>':''}</td><td class="r n">${b.amt.toLocaleString()}</td><td class="r n">${pct(pOf(b.t,b.k),pOf(b.t,b.k)<0.1?1:0)}</td><td class="r n">${f1(b.o)}<small>${b.src==='実'?'':' 予'}</small></td><td class="r n"><b>${plus(b.amt*b.o-tot)}</b></td></tr>`).join('')}
 </tbody></table></div>
 <p class="note">合計 ${yen(tot)}（${pl.bets.length}点${pl.bets.length<pl.all?` ／ 配当が低すぎる組み合わせ${pl.all-pl.bets.length}点は買いません`:''}）。どの買い目が当たっても合計を上回る払戻になるよう、金額を配分しています。</p>`
 :`<p class="tori">${icon('info')}このレースは配当が低すぎて、この買い方には向いていません。ほかの買い方を選んでください。</p>`}`;
}
const POOL={wakuren:15,quin:20,wide:20,exacta:30,trio:30,trif:60},PICK={wakuren:5,quin:5,wide:5,exacta:6,trio:6,trif:6};
function combos(t){
 const c=calc,k=KN(t),ord=ORD(t),idx=a=>ord?a.join('>'):[...a].sort((x,y)=>x-y).join('-');let keys=[];
 if(t==='wakuren'){const cnt={};R.horses.forEach(h=>cnt[h.waku]=(cnt[h.waku]||0)+1);const W2=(a,b)=>Math.min(a,b)+'-'+Math.max(a,b);
  if(c.mode==='nagashi'&&c.wAxis!=null)[...c.wPart].forEach(b=>{if(b!==c.wAxis||cnt[b]>1)keys.push(W2(c.wAxis,b))});
  if(c.mode==='box'){const bs=[...c.wBox];for(let x=0;x<bs.length;x++)for(let y=x;y<bs.length;y++){if(x===y&&cnt[bs[x]]<2)continue;keys.push(W2(bs[x],bs[y]))}}
  if(c.mode==='top'){const P=R._P.wakuren;keys=[...P.keys()].sort((a,b)=>P.get(b)-P.get(a)).slice(0,PICK[t])}
  return [...new Set(keys)].filter(x=>R._P.wakuren.has(x))}
 const perm=a=>a.length<=1?[a]:a.flatMap((x,i)=>perm([...a.slice(0,i),...a.slice(i+1)]).map(r=>[x,...r]));
 if(c.mode==='nagashi'&&c.axis!=null){const ps=[...c.partners].filter(i=>i!==c.axis);
  if(k===2)ps.forEach(a=>keys.push(idx([c.axis,a])));
  else for(let a=0;a<ps.length;a++)for(let b=0;b<ps.length;b++){if(a===b||(!ord&&b<a))continue;keys.push(idx([c.axis,ps[a],ps[b]]))}}
 if(c.mode==='form'&&k===3){const A=[...c.f1],B=[...c.f2],C=[...c.f3];
  for(const x of A)for(const y of B)for(const z of C){if(x===y||x===z||y===z)continue;keys.push(idx(ord?[x,y,z]:[x,y,z]))}}
 if(c.mode==='box'){const bs=[...c.box];
  const sets=[];if(k===2){for(let a=0;a<bs.length;a++)for(let b=a+1;b<bs.length;b++)sets.push([bs[a],bs[b]])}
  else for(let a=0;a<bs.length;a++)for(let b=a+1;b<bs.length;b++)for(let d=b+1;d<bs.length;d++)sets.push([bs[a],bs[b],bs[d]]);
  sets.forEach(x=>(ord?perm(x):[x]).forEach(y=>keys.push(idx(y))))}
 if(c.mode==='top'){const P=R._P[t];keys=[...P.keys()].sort((a,b)=>P.get(b)-P.get(a)).slice(0,PICK[t])}
 return [...new Set(keys)]}

function oddsStamp(){return R.odds_time?`オッズ：JRAの発売中オッズ（${R.odds_time}時点）`:'オッズ：発売前の推定（レース当日の10〜17時は1時間ごと、毎時10分ごろに更新します）'}
async function refreshOdds(){
 const m=$('#rfmsg');if(m)m.textContent='確認しています…';
 try{
  const r=await fetch(new URL('week.json',location.href).href+'?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;
  const nw=await r.json(),x=nw.races.find(q=>q.id===R.id);if(!x)throw 0;
  const changed=(x.odds_time||'')!==(R.odds_time||'')||JSON.stringify(x.horses.map(h=>h.odds_real||h.odds))!==JSON.stringify(R.horses.map(h=>h.odds_real||h.odds));
  if(changed){x.horses.forEach(h=>{const me=R.horses.find(q=>q.num===h.num);if(me){me.odds=h.odds;me.odds_real=h.odds_real}});R.trio_odds=x.trio_odds;R.odds_time=x.odds_time;R.odds_note=x.odds_note;W.generated_at=nw.generated_at;compute();renderTable();renderCalc();renderHeat();$('#rfmsg').textContent=`更新しました。${oddsStamp()}`}
  else $('#rfmsg').textContent=`新しいオッズはまだありません。${oddsStamp()}`;
 }catch(e){if(m)m.textContent='このページでは更新できません。https://quato-9646.github.io/ で開くと更新できます。'}}
function renderCalc(){
 const hs=R.horses,c=calc,t=c.type;
 if(t==='plan'){
  $('#calc').innerHTML=`<h3>${icon('calc')}買い方と期待値</h3>
  <div class="tog wrap" role="group" aria-label="券種">${['plan','win','place','wakuren','quin','exacta','wide','trio','trif'].map(x=>`<button data-t="${x}" aria-pressed="${t===x}" ${x==='wakuren'&&!R.drawn?'disabled title="枠順の確定後に使えます"':''}>${x==='plan'?'おすすめ':BETN[x]}</button>`).join('')}</div>
  ${renderPlanBody()}
  <div class="row" style="margin-top:12px"><button class="btn solid" id="refresh">${icon('reset')}最新のオッズに更新</button><button class="btn" id="reset">オッズを元に戻す</button></div><p class="note" id="rfmsg" aria-live="polite" style="margin:6px 0 0">${esc(oddsStamp())}</p>
  <p class="warn">参考：1頭軸流しと3連単フォーメーションの考え方。確率はAIの予想から、何度もレースを試算して出しています（毎回わずかに変わります）。「予」はオッズ発売前の推定です。的中や利益を保証するものではありません。</p>`;
  const el=$('#calc');
  el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{c.type=b.dataset.t;renderCalc()});
  el.querySelectorAll('[data-k2]').forEach(b=>b.onclick=()=>{c.kind=b.dataset.k2;renderCalc()});
  $('#bud').onchange=e=>{c.budget=+e.target.value;renderCalc()};
  $('#reset').onclick=()=>{delete edits[R.id];store.set('jp-odds',edits);compute();renderTable();renderCalc();renderHeat()};
  $('#refresh').onclick=refreshOdds;
  return}
 const chip=(i,on,grp)=>`<button data-g="${grp}" data-i="${i}" aria-pressed="${on}" aria-label="${esc(hs[i].num)}番 ${esc(hs[i].name)}">${esc(hs[i].num)}</button>`;
 const ord=[...hs.keys()].sort((a,b)=>hs[a].num-hs[b].num);
 let rows,note='',sel='';
 if(t==='win'||t==='place'){
  rows=ord.map(i=>{const o=oddsFor(t,i);return{k:String(i),p:pOf(t,i),o:o.o,src:o.src}}).map(x=>({...x,ev:x.p*x.o})).sort((a,b)=>b.ev-a.ev);
  rows=rows.filter(x=>x.p>=(t==='win'?0.04:0.15));note=`当たる確率が${t==='win'?'4':'15'}%以上で、期待値1.00以上の${BETN[t]}（${rows.filter(x=>x.ev>=1).length}頭）をすべて買った場合`;
 }else{
  sel=`<div class="tog modes" role="group" aria-label="買い方" style="margin-top:10px">
   <button data-m="top" aria-pressed="${c.mode==='top'}">当たりやすい順${PICK[t]}点</button><button data-m="nagashi" aria-pressed="${c.mode==='nagashi'}">${ORD(t)?'1着固定流し':'軸1頭流し'}</button><button data-m="box" aria-pressed="${c.mode==='box'}">ボックス</button>${KN(t)===3?`<button data-m="form" aria-pressed="${c.mode==='form'}">フォーメーション</button>`:''}</div>
  ${t==='wakuren'?(()=>{const ws=[...new Set(hs.map(h=>h.waku))].filter(Boolean).sort((a,b)=>a-b);const wc=(w,on,g)=>`<button data-gw="${g}" data-w="${w}" aria-pressed="${on}" class="wchip"><span class="gate w${w}" style="width:24px;height:24px;font-size:14px">${w}</span></button>`;
   return c.mode==='nagashi'?`<label>軸の枠</label><div class="chips">${ws.map(w=>wc(w,c.wAxis===w,'axis')).join('')}</div><label>相手の枠（同じ枠を選ぶとゾロ目）</label><div class="chips">${ws.map(w=>wc(w,c.wPart.has(w),'partner')).join('')}</div>`:c.mode==='box'?`<label>選ぶ枠（2つ以上）</label><div class="chips">${ws.map(w=>wc(w,c.wBox.has(w),'box')).join('')}</div>`:''})():''}
  ${t!=='wakuren'&&c.mode==='nagashi'?`<label>${ORD(t)?'1着に固定する馬':'軸（1頭）'}</label><div class="chips">${ord.map(i=>chip(i,c.axis===i,'axis')).join('')}</div>
   <label>${ORD(t)?(KN(t)===3?'2・3着の相手（複数）':'2着の相手（複数）'):'相手（複数）'}</label><div class="chips">${ord.map(i=>chip(i,c.partners.has(i)&&i!==c.axis,'partner')).join('')}</div>`:''}
  ${KN(t)===3&&c.mode==='form'?[['f1',ORD(t)?'1着':'1列目'],['f2',ORD(t)?'2着':'2列目'],['f3',ORD(t)?'3着':'3列目']].map(([g,l])=>`<label>${l}（複数可）</label><div class="chips">${ord.map(i=>chip(i,c[g].has(i),g)).join('')}</div>`).join('')+`<p class="note">${ORD(t)?'1着・2着・3着に置く馬をそれぞれ選びます。':'3列から1頭ずつ選んだ組み合わせを買います（同じ組み合わせは1点にまとめます）。'}</p>`:''}
  ${t!=='wakuren'&&c.mode==='box'?`<label>選ぶ馬（${KN(t)}頭以上）</label><div class="chips">${ord.map(i=>chip(i,c.box.has(i),'box')).join('')}</div>`:''}
  ${c.mode==='top'?`<p class="note">AIが当たる確率が高いと見た順に${PICK[t]}点選びます。配当が低すぎる組み合わせは買いません。</p>`:''}`;
  rows=combos(t).map(k=>{const o=oddsFor(t,k),p=pOf(t,k);return{k,p,o:o.o,src:o.src,ev:p*o.o}}).sort((a,b)=>b.p-a.p);
 }
 let buy=(t==='win'||t==='place')?rows.filter(x=>x.ev>=1):rows;
 const stake=(t==='win'||t==='place')?c.winStake:c.stake;
 let dropped=0;
 if(buy.length){const tb=Math.max(100,c.total||1000),a=allocate(buy.map(x=>x.o),tb,buy.map(x=>MARGIN(x.src)),buy.map(x=>x.p));
  buy.forEach((x,i)=>x.amt=a[i]);dropped=buy.filter(x=>!x.amt).length;buy=buy.filter(x=>x.amt>0)}
 else buy.forEach(x=>x.amt=stake);
 const inv=buy.reduce((s,x)=>s+x.amt,0),ret=buy.reduce((s,x)=>s+x.p*x.o*x.amt,0),hit=t==='place'?1-buy.reduce((s,x)=>s*(1-x.p),1):buy.reduce((s,x)=>s+x.p,0);
 const amtOf=new Map(buy.map(x=>[x.k,x.amt]));
 const lab=x=>t==='wakuren'?`<span class="fin">${x.k.split('-').map(w=>`<span class="gate w${w}" style="width:22px;height:22px;font-size:13px">${w}</span>`).join('')}</span>`:(t==='win'||t==='place')?`<span class="gate w${hs[+x.k].waku||0}">${esc(hs[+x.k].num)}</span> ${esc(hs[+x.k].name)}`:`<span class="n">${numsOf(x.k)}</span>`;
 $('#calc').innerHTML=`<h3>${icon('calc')}期待値の計算</h3>
 <div class="tog wrap" role="group" aria-label="券種">${['plan','win','place','wakuren','quin','exacta','wide','trio','trif'].map(x=>`<button data-t="${x}" aria-pressed="${t===x}" ${x==='wakuren'&&!R.drawn?'disabled title="枠順の確定後に使えます"':''}>${x==='plan'?'おすすめ':BETN[x]}</button>`).join('')}</div>
 ${sel}
 <label for="tt">合計の予算</label><div class="row"><input id="tt" type="number" min="100" step="100" value="${c.total||1000}"><span>円</span></div>
 <div class="out">${note?`<div class="cap">${note}</div>`:''}<div class="res">${inv?f2(ret/inv):'–'}</div><div class="cap">期待回収率（1.00で元が戻る計算）</div>
 <div class="k" style="margin-top:12px"><span>点数</span><span class="n">${buy.length}点</span><span>投資</span><span class="n">${yen(inv)}</span><span>的中確率${t==='place'?'（1頭以上）':''}</span><span class="n">${pct(hit)}</span><span>期待払戻</span><span class="n">${yen(ret)}</span></div></div>
 <div class="combos all"><table><thead><tr><th>${t==='win'||t==='place'?'馬':'組み合わせ'}</th><th class="r">確率</th><th class="r">オッズ</th><th class="r">期待値</th><th class="r">金額</th><th class="r">当たった時</th></tr></thead><tbody>${rows.map(x=>{const a=amtOf.get(x.k)||0,g=a?Math.round(a*x.o)-inv:null;return `<tr class="${a?'':'off'}"><td>${lab(x)}</td><td class="r n">${pct(x.p)}</td><td class="r n">${f1(x.o)}<small>${x.src==='実'?'':' 予'}</small></td><td class="r"><span class="ev ${x.ev>=1?'hi':''}">${f2(x.ev)}</span></td><td class="r n">${a?a.toLocaleString():'–'}</td><td class="r n">${g==null?'買わない':`<b>${plus(g)}</b>`}</td></tr>`}).join('')||'<tr><td colspan="6">馬を選ぶと組み合わせが出ます</td></tr>'}</tbody></table></div>
 <div class="row" style="margin-top:12px"><button class="btn solid" id="refresh">${icon('reset')}最新のオッズに更新</button><button class="btn" id="reset">オッズを元に戻す</button></div><p class="note" id="rfmsg" aria-live="polite" style="margin:6px 0 0">${esc(oddsStamp())}</p>
 <p class="warn">「予」はオッズ発売前の推定です（払戻率 単勝・複勝80%、枠連・馬連・ワイド77.5%、馬単・3連複75%、3連単72.5%で計算）。${R.trio_odds?'3連複はJRAの発売中オッズを使っています。':''}期待値はAIの確率が正しいと仮定した計算で、過去の検証では回収率100%を超えていません。</p>`;
 const el=$('#calc');
 el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{c.type=b.dataset.t;if(c.mode==='form'&&KN(c.type)!==3)c.mode='top';renderCalc()});
 el.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{c.mode=b.dataset.m;renderCalc()});
 el.querySelectorAll('.chips button[data-gw]').forEach(b=>b.onclick=()=>{const w=+b.dataset.w,g=b.dataset.gw;
  if(g==='axis')c.wAxis=w;else if(g==='partner'){c.wPart.has(w)?c.wPart.delete(w):c.wPart.add(w)}else{c.wBox.has(w)?c.wBox.delete(w):c.wBox.add(w)}renderCalc()});
 el.querySelectorAll('.chips button[data-g]').forEach(b=>b.onclick=()=>{const i=+b.dataset.i,g=b.dataset.g;
  if(g==='axis'){c.axis=i;c.partners.delete(i)}else if(g==='partner'){c.partners.has(i)?c.partners.delete(i):c.partners.add(i)}else if(g==='f1'||g==='f2'||g==='f3'){c[g].has(i)?c[g].delete(i):c[g].add(i)}else{c.box.has(i)?c.box.delete(i):c.box.add(i)}renderCalc()});
 const st=$('#st');if(st)st.onchange=()=>{const v=Math.max(100,Math.round((+st.value||100)/100)*100);if(t==='win'||t==='place')c.winStake=v;else c.stake=v;renderCalc()};
 const tt=$('#tt');if(tt)tt.onchange=()=>{c.total=Math.max(100,Math.round((+tt.value||100)/100)*100);renderCalc()};
 $('#reset').onclick=()=>{delete edits[R.id];store.set('jp-odds',edits);compute();renderTable();renderCalc();renderHeat()};
 $('#refresh').onclick=refreshOdds;
}
function bars(rows,mine,label){
 const mx=Math.max(...rows.map(x=>x.rate),0.01)*1.15, avg=rows.length?rows.reduce((s,x)=>s+x.top3,0)/Math.max(rows.reduce((s,x)=>s+x.n,0),1):0;
 return rows.map(x=>`<div class="bar ${mine.has(x.k)?'mine':''}"><span class="lab">${label(x)}</span>
 <span class="track"><span class="fill" style="width:${x.rate/mx*100}%"></span><span class="avg" style="left:${avg/mx*100}%"></span></span>
 <span class="v">${pct(x.rate,1)}<small>${x.n}頭 指数${f2(x.idx)}</small></span></div>`).join('')}
function renderBias(){
 const c=R.course,hs=R.horses;
 const mw=new Set(hs.map(h=>h.waku)),ms=new Set(hs.map(h=>h.style));
 const tbl=(rows,kind)=>rows.length?`<table class="mini"><thead><tr><th>${kind}</th><th class="r">騎乗/頭</th><th class="r">勝</th><th class="r">3着内</th><th class="r">3着内率</th><th class="r">指数</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${esc(x.name)}${x.horses?`<br><small style="color:var(--sub)">${esc(x.horses)}</small>`:''}</td><td class="r n">${x.n}</td><td class="r n">${x.win}</td><td class="r n">${x.top3}</td><td class="r n">${pct(x.rate)}</td><td class="r n"><b>${f2(x.idx)}</b></td></tr>`).join('')}</tbody></table>`:'<p class="note">このコースの重賞での記録がありません。</p>';
 $('#bias').innerHTML=`
 <div><h4>${icon('gate')}枠番別の3着内率</h4><p class="s">${c.waku_note}${R.drawn?'。太字は今回出走馬がいる枠':''}</p>${bars(c.waku,R.drawn?mw:new Set(),x=>`<span class="gate w${x.k}" style="width:22px;height:22px;font-size:13px">${x.k}</span>`)}</div>
 <div><h4>${icon('style')}脚質別の3着内率</h4><p class="s">脚質はレース前の近走の通過順から判定（結果の位置ではありません）。判定できた${pct(c.style_cov,0)}の馬で集計</p>${bars(c.style,ms,x=>STYLE[x.k])}</div>
 <div><h4>${icon('jk')}今回の騎手（${esc(R.venue+R.surface)}の重賞）</h4>${tbl(c.jockeys,'騎手')}</div>
 <div><h4>${icon('blood')}今回の父（${esc(c.blood_label)}の重賞）</h4>${tbl(c.sires,'父')}</div>`;
}
function renderHist(){
 const e=R.editions||[];
 $('#hist').innerHTML=e.length?`<div class="tbl-scroll"><table><thead><tr><th>年</th><th>場</th><th class="r">頭数</th><th>ペース</th><th>1着</th><th>2着</th><th>3着</th></tr></thead><tbody>${e.map(x=>`<tr><td class="n">${esc(x.year)}</td><td>${esc(x.venue)}</td><td class="r n">${x.n}</td><td>${esc({H:'ハイ',M:'ミドル',S:'スロー'}[x.pace]||'–')}</td>${x.top.map(t=>`<td><span class="gate w${t.waku}" style="width:22px;height:22px;font-size:13px">${t.num}</span> ${esc(t.horse)}<br><small style="color:var(--sub)">${t.pop}人気 通過${esc(t.passage||'–')}</small></td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'<p class="note">過去の同名レースが見つかりませんでした。</p>';
}
function renderMethod(){
 if(R.light){$('#method').innerHTML=`<p><b>AI勝率</b>：2021年からのJRAの全レース（約2万レース）で学習した機械学習のモデルで、各馬の戦績、走破タイムを競馬場・距離・その日の馬場で直したスピード指数、上がりの速さ、クラスの上げ下げ、近走の位置取り、騎手・調教師の直近1年の成績、枠、レースのラップの形から勝つ確率を出します。<b>当日のオッズや人気は使いません</b>。</p><p><b>総合勝率</b>：AI勝率と、人気から見た勝率（人気順ごとの過去の勝率）を合わせた確率です。オッズの発売中は AI 15％・人気 85％ の割合で合わせています。2025年〜の全レース（約6,700レース）で割合を変えて比べ、総合勝率1位（◎）の1着率がいちばん高くなる割合です（◎の1着率は約33％で、1番人気を買い続けた場合とほぼ同じです）。</p><h4>注意</h4><p>この予想は個人の分析で、的中や利益を保証するものではありません。馬券は自己責任で、無理のない範囲でお楽しみください。勝馬投票券（馬券）は20歳未満の方は購入できません。データはJRA公式サイト（www.jra.go.jp）の成績から集計しています。</p>`;return}
 const b=W.backtest;
 $('#method').innerHTML=`${W.method_html}
 <h4>過去のレースでの検証（${esc(b.period)}・${b.races}レース、学習に使っていない期間）</h4>
 <div class="tbl-scroll"><table class="bt"><thead><tr><th>買い方</th><th class="r">的中</th><th class="r">的中率</th><th class="r">回収率</th><th class="r">最も大きい払戻1本を除く</th></tr></thead><tbody>${b.rows.map(x=>`<tr><td>${esc(x.label)}</td><td class="r n">${x.hits}/${x.races}</td><td class="r n">${pct(x.hit_rate)}</td><td class="r n"><b>${pct(x.roi)}</b></td><td class="r n">${pct(x.roi_ex1)}</td></tr>`).join('')}</tbody></table></div>
 <p>${esc(b.note)}</p>
 ${W.plan_bt2?`<h4>おすすめの買い方の検証（同じ期間、実際の払戻）</h4><div class="tbl-scroll"><table class="bt"><thead><tr><th>買い方</th><th class="r">1レースの金額</th><th class="r">的中率</th><th class="r">回収率</th><th class="r">最も大きい払戻1本を除く</th></tr></thead><tbody>${KINDS.map(([k,l])=>{const x=W.plan_bt2[k];return x?`<tr><td>${l}</td><td class="r n">${x.budget.toLocaleString()}円</td><td class="r n"><b>${pct(x.hit_rate)}</b></td><td class="r n"><b>${pct(x.roi)}</b></td><td class="r n">${pct(x.roi_ex1)}</td></tr>`:`<tr><td>${l}</td><td colspan="4">過去の払戻データなし</td></tr>`}).join('')}</tbody></table></div>
 <p>軸は、AI勝率の上位3頭のうち3着以内に来る確率がいちばん高い馬です。どの買い方も回収率は100%に届いていません。</p>`:''}
 <h4>注意</h4><p>この予想は個人の分析で、的中や利益を保証するものではありません。馬券は自己責任で、無理のない範囲でお楽しみください。勝馬投票券（馬券）は20歳未満の方は購入できません。データはJRA公式サイト（www.jra.go.jp）の成績から集計しています。</p>`;
}
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('#drawer').hidden)closeHorse();else if(!$('#menu').hidden)closeMenu()});
document.querySelector('.dback')?.addEventListener('click',()=>closeHorse());

/* ---- 右下の目次：今のページの見出しを集めて、押すとその場所へ移る ---- */
function tocItems(){
 const out=[];
 document.querySelectorAll('#main section, #main aside.calc').forEach((s,i)=>{
  const h=s.querySelector(':scope > h3, :scope > div > h3, :scope h3');if(!h||s.closest('.drawer'))return;
  if(out.some(o=>o.el.contains(s)&&o.el!==s&&o.h===h))return;
  if(!s.id)s.id='sec'+i;
  const lab=(s.id==='s-result'?'結果':h.textContent).trim().replace(/（.*$/,'');
  if(!out.some(o=>o.h===h))out.push({el:s,h,lab});
 });
 return out;
}
function closeToc(){const t=$('#toc'),f=$('#fab');if(!t||t.hidden)return;t.hidden=true;f.setAttribute('aria-expanded','false')}
function openToc(){
 const t=$('#toc'),f=$('#fab'),it=tocItems();
 t.innerHTML='<div class="tt">このページの項目</div>'+(it.length?it.map(o=>`<a href="#${o.el.id}" data-to="${o.el.id}">${esc(o.lab)}</a>`).join(''):'<div class="tt">項目はありません</div>')+'<a href="#" data-to="top">ページの先頭へ</a>';
 t.hidden=false;f.setAttribute('aria-expanded','true');t.querySelector('a')?.focus();
 t.querySelectorAll('a').forEach(a=>a.onclick=e=>{e.preventDefault();closeToc();const id=a.dataset.to;
  if(id==='top'){window.scrollTo({top:0,behavior:'smooth'});return}
  const el=document.getElementById(id);if(!el)return;const hd=document.querySelector('header');const off=(hd&&getComputedStyle(hd).position.match(/sticky|fixed/)?hd.offsetHeight:0)+8;
  window.scrollTo({top:el.getBoundingClientRect().top+scrollY-off,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  const h=el.querySelector('h3');if(h){h.setAttribute('tabindex','-1');h.focus({preventScroll:true})}});
}
(()=>{const f=document.getElementById('fab');if(!f)return;f.onclick=e=>{e.stopPropagation();$('#toc').hidden?openToc():closeToc()};
 document.addEventListener('click',e=>{if(!e.target.closest('#toc,#fab'))closeToc()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#toc').hidden){closeToc();f.focus()}});})();
window.addEventListener('hashchange',()=>{if(W&&W.page)return;const s=location.hash.slice(1);if(W&&(s==='record'||(s!==R?.slug&&W.races.some(r=>r.slug===s))))select(s,true)});
load();
}
