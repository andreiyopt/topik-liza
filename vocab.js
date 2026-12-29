'use strict';
// Static vocabulary and shared per-word progress. Preferences are local to each browser.
const WORDS=window.TOPIK_VOCAB||[],WORD_MAP=new Map(WORDS.map(w=>[w.id,w]));
const WORD_STATES=[['known','Запомнил','green'],['review','Подучить','yellow'],['forgot','Не помню','pink']];
const WORD_MODES=[['ko','Кор → рус'],['ru','Рус → кор'],['both','Оба языка']];
const WORD_SCOPES=[['prepare','К следующей главе'],['learned','Пройденные'],['all','Все слова'],['range','Диапазон пройденных']];
const WORD_GROUPS=[...new Set(WORDS.map(w=>w.level+'|'+w.group))];
const WORD_CHAPTERS=[...Array.from({length:16},(_,i)=>[1,i+1]),...Array.from({length:18},(_,i)=>[2,i+1])];
let wordPage=0,wordQuery='',wordGroup='',wordFilter='',wordScope='prepare',wordMode='ko',wordRevealed=new Set(),dailyRevealed=false,dailyWordId='',vocabSyncWarning=false;
const wordSection=w=>Number(w.group.match(/^\d+/)?.[0]||0);
const chapterRank=(level,n)=>(level===2?16:0)+n;
const wordRank=w=>chapterRank(w.level,wordSection(w));
const wordData=w=>get('vocab:'+w.id)||{};
const wordTranslation=w=>wordData(w).translation||w.ru;
function wordLearned(w){
 if(w.level===1)return true;
 const n=wordSection(w),u=unit(n);
 if(!n)return false;
 return w.group.startsWith(n+'.1')?!!u.a:w.group.startsWith(n+'.2')?!!u.b:unitDone(n);
}
function prepareChapter(){return contiguous()<18?contiguous()+1:0}
function preparationWords(){const n=prepareChapter();return n?WORDS.filter(w=>w.level===2&&wordSection(w)===n&&/^\d+\.[12](?:\s|$)/.test(w.group)):[]}
function prepDeadline(){let n=prepareChapter();return scheduledLessons().find(l=>l.kind==='book'&&l.section===n)?.date||''}
function prepSummary(){
 const n=prepareChapter(),a=preparationWords(),checked=a.filter(w=>wordData(w).checked).length,due=prepDeadline();
 if(!n)return '<div class="notice green">Все главы учебника пройдены! Время повторять слова.</div>';
 return '<div class="vocab-prep-summary"><div><b>2급 · '+n+'.1 и '+n+'.2</b><small>'+ (a.length?checked+' / '+a.length+' переводов проверено':'Список слов этой главы ещё не загружен')+(due?' · Срок: '+fmt(due):'')+'</small></div>'+btn('Подготовить слова →','vocab-prepare','light compact')+'</div>';
}
function wordRangeOptions(value){return WORD_CHAPTERS.map(([l,n])=>'<option value="'+chapterRank(l,n)+'" '+(Number(value)===chapterRank(l,n)?'selected':'')+'>'+l+'급 · раздел '+n+'</option>').join('')}
function wordRangeSelect(prefix,lo,hi){return '<div class="vocab-range"><label>От<select id="'+prefix+'From">'+wordRangeOptions(lo)+'</select></label><label>До<select id="'+prefix+'To">'+wordRangeOptions(hi)+'</select></label></div>'}
function wordScopeRows(scope,lo=1,hi=34){
 if(scope==='prepare')return preparationWords();
 if(scope==='all')return WORDS;
 if(scope==='range'){let a=Math.min(Number(lo),Number(hi)),b=Math.max(Number(lo),Number(hi));return WORDS.filter(w=>wordLearned(w)&&wordRank(w)>=a&&wordRank(w)<=b)}
 return WORDS.filter(wordLearned);
}
function wordOptions(pairs,current){return pairs.map(([v,t])=>'<option value="'+E(v)+'" '+(v===current?'selected':'')+'>'+E(t)+'</option>').join('')}
function wordStateButtons(w){
 const data=wordData(w);
 return '<div class="vocab-state" role="group" aria-label="Запоминание">'+WORD_STATES.map(([s,t,c])=>'<button type="button" class="word-state '+c+(data.status===s?' selected':'')+'" aria-pressed="'+(data.status===s)+'" data-action="vocab-status" data-id="'+w.id+'" data-state="'+s+'"><span class="word-state-icon" aria-hidden="true">'+({known:'✓',review:'↻',forgot:'−'}[s])+'</span><span>'+t+'</span></button>').join('')+'</div>';
}
function wordPractice(w,mode,revealed,isDaily=false){
 const flip=mode==='ru',answer=flip?w.ko:wordTranslation(w),prompt=flip?wordTranslation(w):w.ko,show=mode==='both'||revealed;
 return '<div class="word-prompt '+(flip?'ru':'ko')+'">'+E(prompt)+'</div>'+(show?'<div class="word-answer '+(flip?'ko':'ru')+'">'+E(answer)+'</div>':'<button type="button" class="word-reveal" data-action="'+(isDaily?'daily-reveal':'vocab-reveal')+'" data-id="'+w.id+'">Показать '+(flip?'корейский':'перевод')+' <span>↗</span></button>');
}
function wordPreparation(w){
 const d=wordData(w),checked=!!d.checked;
 return '<div class="word-prompt ko">'+E(w.ko)+'</div>'+
 '<form class="word-draft" data-word-form="'+w.id+'"><input aria-label="Мой перевод" name="translation" maxlength="300" placeholder="Напиши свой перевод…" value="'+E(d.draft||'')+'"><button class="button soft compact" type="submit">'+(checked?'Сравнить снова':'Проверить')+'</button>'+(!checked?'<button type="button" class="button light compact" data-action="vocab-unknown" data-id="'+w.id+'">Не знаю</button>':'')+'</form>'+
 (checked?'<div class="vocab-compare"><div><small>Эталонный перевод</small><b>'+E(w.ru)+'</b></div><div><small>В словаре сейчас</small><b>'+E(wordTranslation(w))+'</b></div></div>'+
 (d.draft&&d.draft!==w.ru?'<div class="word-choice"><span class="small muted">Какой перевод использовать при повторении?</span><div class="row-actions"><button class="button '+(d.translation===d.draft?'main':'light')+' compact" data-action="vocab-choice" data-choice="mine" data-id="'+w.id+'">Оставить мой</button><button class="button '+(!d.translation?'main':'light')+' compact" data-action="vocab-choice" data-choice="reference" data-id="'+w.id+'">Использовать эталон</button></div></div>':''):'');
}
function wordCard(w,prepare){
 const d=wordData(w);
 return '<article class="word-card"><div class="word-meta"><span>'+w.level+'급 · '+E(w.group)+'</span><span>'+E(w.pos)+'</span></div>'+
 (prepare?wordPreparation(w):wordPractice(w,wordMode,wordRevealed.has(w.id)))+
 (!prepare&&d.translation&&wordRevealed.has(w.id)?'<div class="small muted">Эталон: '+E(w.ru)+'</div>':'')+
 wordStateButtons(w)+'</article>';
}
function vocabPage(){return title('Слова','Учебный словарь 1급 и 2급 · '+WORDS.length+' позиций')+studyTabsHTML()+(studyTab==='quiz'?quizHTML():studyTab==='stats'?wordStatsHTML():vocabDictionaryHTML())}
function vocabDictionaryHTML(){
 const lo=db.prefs.vocabFrom||1,hi=db.prefs.vocabTo||34,scopeRows=wordScopeRows(wordScope,lo,hi);
 const query=wordQuery.trim().toLowerCase();
 const all=scopeRows.filter(w=>(!wordGroup||wordGroup===w.level+'|'+w.group)&&(!query||w.ko.toLowerCase().includes(query)||w.ru.toLowerCase().includes(query)||wordTranslation(w).toLowerCase().includes(query))&&(!wordFilter||(wordFilter==='unmarked'?!wordData(w).status:wordData(w).status===wordFilter)));
 const size=24,max=Math.max(1,Math.ceil(all.length/size));wordPage=clamp(wordPage,0,max-1);
 const known=scopeRows.filter(w=>wordData(w).status==='known').length,review=scopeRows.filter(w=>wordData(w).status==='review').length,forgot=scopeRows.filter(w=>wordData(w).status==='forgot').length;
 return '<section class="card vocab-next"><h2>Подготовка к следующей главе</h2>'+prepSummary()+(vocabSyncWarning?'<div class="notice pink">Новые словарные отметки сохранены на этом устройстве. Для общего доступа нужно обновить SQL в Supabase.</div>':'')+'</section>'+
 '<section class="card"><div class="vocab-filters"><label>Набор слов<select id="wordScope">'+wordOptions(WORD_SCOPES,wordScope)+'</select></label>'+
 (wordScope!=='prepare'?'<label>Режим<select id="wordMode">'+wordOptions(WORD_MODES,wordMode)+'</select></label>':'')+
 '<label>Раздел<select id="wordGroup">'+wordOptions([['','Все подразделы'],...WORD_GROUPS.filter(g=>scopeRows.some(w=>w.level+'|'+w.group===g)).map(g=>[g,g.replace('|','급 · ')])],wordGroup)+'</select></label>'+
 '<label>Запоминание<select id="wordFilter">'+wordOptions([['','Все статусы'],...WORD_STATES.map(([s,t])=>[s,t]),['unmarked','Не отмечено']],wordFilter)+'</select></label></div>'+
 (wordScope==='range'?wordRangeSelect('vocab',lo,hi):'')+
 '<form class="vocab-search" id="wordSearch"><input name="q" placeholder="Поиск по слову или переводу" value="'+E(wordQuery)+'"><button type="submit" class="button light compact">Найти</button></form>'+
 '<div class="word-totals"><span>'+pill('Запомнил '+known,'green')+'</span><span>'+pill('Подучить '+review,'yellow')+'</span><span>'+pill('Не помню '+forgot,'pink')+'</span><span class="muted small">'+all.length+' слов в выборке</span></div>'+
 (wordScope==='prepare'?'<p class="small muted">Сначала впиши свой перевод, затем сравни его с эталоном. Оценка и выбранный перевод сохраняются в общем дневнике.</p>':'')+
 (all.length?'<div class="word-grid">'+all.slice(wordPage*size,(wordPage+1)*size).map(w=>wordCard(w,wordScope==='prepare')).join('')+'</div>':empty('Нет слов с такими параметрами. Попробуй другой раздел или фильтр.'))+
 (max>1?'<div class="word-pages"><button class="button light compact" data-action="vocab-page" data-i="'+(wordPage-1)+'" '+(wordPage===0?'disabled':'')+'>← Назад</button><span>'+ (wordPage+1)+' / '+max+'</span><button class="button light compact" data-action="vocab-page" data-i="'+(wordPage+1)+'" '+(wordPage===max-1?'disabled':'')+'>Дальше →</button></div>':'')+
 '</section><p class="small muted">Переводы — учебные подсказки, составленные для этих списков. В исходных файлах были пропуски; не добавленные подразделы появятся после загрузки новых слов.</p>';
}
function dailyRows(){return wordScopeRows(db.prefs.dailyScope||'learned',db.prefs.dailyFrom||1,db.prefs.dailyTo||34)}
function chooseDaily(){const a=dailyRows();let available=a.filter(w=>w.id!==dailyWordId);if(!available.length)available=a;dailyWordId=(db.prefs.dailyOrder==='random'?available[Math.floor(Math.random()*available.length)]:smartWordPick(a,dailyWordId))?.id||'';dailyRevealed=false;}
function dailyWordHTML(){
 const rows=dailyRows();if(!rows.some(w=>w.id===dailyWordId))chooseDaily();
 const w=WORD_MAP.get(dailyWordId),scope=db.prefs.dailyScope||'learned',mode=db.prefs.dailyMode||'ko';
 return '<div class="daily-controls"><label>Набор<select id="dailyScope">'+wordOptions(WORD_SCOPES.filter(([s])=>s!=='prepare'),scope)+'</select></label><label>Режим<select id="dailyMode">'+wordOptions(WORD_MODES,mode)+'</select></label></div>'+
 (scope==='range'?wordRangeSelect('daily',db.prefs.dailyFrom||1,db.prefs.dailyTo||34):'')+'<label class="daily-order">Подбор<select id="dailyOrder">'+wordOptions([['smart','Умное повторение'],['random','Случайный']],db.prefs.dailyOrder||'smart')+'</select></label>'+
 (w?'<div class="daily-word"><div class="word-meta">'+w.level+'급 · '+E(w.group)+' · '+E(w.pos)+'</div>'+wordPractice(w,mode,dailyRevealed,true)+wordStateButtons(w)+'</div>':empty('В выбранном диапазоне нет пройденных слов.'))+
 '<div class="row-actions">'+btn('Следующее слово →','daily-next','main compact')+link('Словарь','vocab','light compact')+'</div>';
}
function resetWordFilters(){wordPage=0;wordGroup='';wordFilter='';wordQuery='';wordRevealed.clear()}
function wordAction(a,id,b){
 const w=WORD_MAP.get(id);
 switch(a){
 case 'vocab-prepare':wordScope='prepare';resetWordFilters();go('vocab');return true;
 case 'vocab-reveal':if(w){wordRevealed.add(id);render()}return true;
 case 'daily-reveal':dailyRevealed=true;render();return true;
 case 'daily-next':chooseDaily();render();return true;
 case 'vocab-page':wordPage=Number(b.dataset.i);wordRevealed.clear();render();return true;
 case 'vocab-status':if(w){let d=wordData(w),status=b.dataset.state;if(WORD_STATES.some(([s])=>s===status)){set('vocab:'+id,{...d,status:d.status===status?'':status});recordWordPractice(id,d.status===status?'':status);render()}}return true;
 case 'vocab-unknown':if(w){set('vocab:'+id,{...wordData(w),checked:true,status:'forgot'});recordWordPractice(id);render()}return true;
 case 'vocab-choice':if(w){let d=wordData(w);if(b.dataset.choice==='mine'&&!d.draft)return true;set('vocab:'+id,{...d,translation:b.dataset.choice==='mine'?d.draft:''});render();toast('Перевод сохранён')}return true;
 default:return false;
 }
}
function wordChange(x){
 switch(x.id){
 case 'wordScope':wordScope=x.value;resetWordFilters();render();return true;
 case 'wordMode':wordMode=x.value;wordRevealed.clear();render();return true;
 case 'wordGroup':wordGroup=x.value;wordPage=0;wordRevealed.clear();render();return true;
 case 'wordFilter':wordFilter=x.value;wordPage=0;wordRevealed.clear();render();return true;
 case 'vocabFrom':case 'vocabTo':pref(x.id,Number(x.value));wordPage=0;wordGroup='';wordRevealed.clear();render();return true;
 case 'dailyScope':pref('dailyScope',x.value);chooseDaily();render();return true;
 case 'dailyMode':pref('dailyMode',x.value);dailyRevealed=false;render();return true;
 case 'dailyFrom':case 'dailyTo':pref(x.id,Number(x.value));chooseDaily();render();return true;
 default:return false;
 }
}
function wordSubmit(e){
 if(e.target.id==='wordSearch'){e.preventDefault();wordQuery=String(new FormData(e.target).get('q')||'');wordPage=0;wordRevealed.clear();render();return true}
 const id=e.target.dataset.wordForm;if(!id)return false;
 e.preventDefault();const w=WORD_MAP.get(id);if(!w)return true;
 const draft=String(new FormData(e.target).get('translation')||'').trim();if(!draft){toast('Сначала напиши перевод или нажми «Не знаю».');return true}
 const d=wordData(w);set('vocab:'+id,{...d,draft,checked:true});recordWordPractice(id);render();return true;
}
