'use strict';
// Homework, vocabulary practice, study streaks and personal visual themes.
const TASK_PRIORITIES=[['required','Обязательное'],['optional','Необязательное']];
const THEME_CHOICES=[['pink','Розовая'],['neutral','Минималистичная'],['dark','Тёмная']];
function themeMode(){return THEME_CHOICES.some(([id])=>id===db.prefs.theme)?db.prefs.theme:'pink'}
function applyTheme(){let mode=themeMode();document.documentElement.dataset.theme=mode;document.documentElement.style.colorScheme=mode==='dark'?'dark':'light';let meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=mode==='dark'?'#15191f':mode==='neutral'?'#f5f6f8':'#fff4f6'}
function themeCard(){
 return card('Оформление','<div class="theme-options">'+THEME_CHOICES.map(([id,label])=>'<button class="theme-option '+(themeMode()===id?'active':'')+'" data-action="theme-choice" data-theme-id="'+id+'" aria-pressed="'+(themeMode()===id)+'"><span class="theme-preview '+id+'"><i></i><i></i><i></i></span><b>'+label+'</b>'+(themeMode()===id?'<small>Выбрана</small>':'')+'</button>').join('')+'</div><p class="muted small">Тема сохраняется на этом устройстве. У второго участника оформление не изменится.</p>');
}
const isRequired=t=>t.priority!=='optional';
function taskItems(t){return Array.isArray(t?.items)?t.items.filter(i=>i&&typeof i.id==='string'&&typeof i.text==='string'):[]}
function taskSummary(t){const items=taskItems(t);return {done:items.filter(i=>i.done).length,total:items.length}}
function taskDeadline(d,done,inherited=false){
 let overdue=!done&&d&&d<today();return '<small class="'+(overdue?'deadline-overdue':'task-deadline')+'">'+(d?'До '+fmt(d)+(inherited?' · общий срок':'')+(overdue?' · просрочено':''):'Дедлайн не назначен')+'</small>';
}
function enhancedTaskRow(t){
 let l=scheduledLessons().find(x=>x.id===t.lessonId)||get(t.lessonId||''),items=taskItems(t),p=taskSummary(t);
 return '<div class="task-block '+(t.done?'task-complete':'')+'"><div class="item-row task-head '+(t.done?'done':'')+'"><input class="check" type="checkbox" aria-label="Всё задание: '+E(t.text)+'" data-toggle="task" '+lessonAttrs(t.id)+' '+(t.done?'checked':'')+'><div class="item-main"><div class="task-title"><b>'+E(t.text)+'</b><span class="task-priority '+(isRequired(t)?'required':'optional')+'">'+(isRequired(t)?'Обязательное':'По желанию')+'</span></div>'+taskDeadline(t.due,t.done)+(l?.date?'<small>К уроку '+fmt(l.date)+'</small>':'')+'</div><button class="icon-btn" data-action="edit-task" '+lessonAttrs(t.id)+' title="Изменить">✎</button></div>'+
 (items.length?'<div class="task-checklist"><div class="task-checklist-progress"><span>'+p.done+' / '+p.total+' подпунктов</span><div class="micro-progress"><i style="width:'+percent(p.done,p.total)+'%"></i></div></div>'+items.map(i=>'<label class="task-subitem '+(i.done?'completed':'')+'"><input class="check" type="checkbox" data-toggle="task-item" '+lessonAttrs(t.id)+' data-item-id="'+E(i.id)+'" '+(i.done?'checked':'')+' aria-label="'+E(i.text)+'"><span class="task-subtext"><span>'+E(i.text)+'</span>'+taskDeadline(i.due||t.due,i.done,!i.due)+'</span></label>').join('')+'</div>':'')+'</div>';
}
function taskEditorItem(i={}){
 let id=i.id||uid();
 return '<div class="task-editor-item" data-editor-id="'+E(id)+'"><div class="task-editor-line"><input aria-label="Подпункт выполнен" type="checkbox" data-editor-done '+(i.done?'checked':'')+'><input aria-label="Название подпункта" data-editor-text type="text" maxlength="500" required value="'+E(i.text||'')+'" placeholder="Что нужно сделать?"><button type="button" class="icon-btn" data-action="task-remove-item" title="Удалить подпункт" aria-label="Удалить подпункт">×</button></div><label class="task-editor-date"><span>Свой дедлайн (необязательно)</span><input type="date" data-editor-due value="'+E(i.due||'')+'"></label></div>';
}
function refreshTaskEditor(){
 let items=$('#taskEditorItems');if(!items)return;let row=$('#taskSingleDone'),cb=row?.querySelector('input');
 if(row){row.hidden=items.children.length>0;if(cb)cb.disabled=row.hidden}
 let n=$('#taskItemCount');if(n)n.textContent=items.children.length?String(items.children.length):'';
}
function enhancedTaskModal(x={},id='',linkedId=''){
 let n=nextEvent(),lid=x.lessonId??linkedId??'',selected=lid||(!id?n?.id||'':''),options=[['','Без привязки к уроку'],...scheduledLessons().map(l=>[l.id,fmtShort(l.date)+' · '+lessonLabel(l)])];
 if(selected&&!options.some(([v])=>v===selected)){let l=get(selected);if(l?.date)options.push([selected,fmtShort(l.date)+' · '+lessonLabel(l)]);else selected=''}
 let chosen=scheduledLessons().find(l=>l.id===selected)||get(selected);
 modal(id?'Изменить домашнее задание':'Новое домашнее задание',hidden(id)+textArea('Название задания','text',x.text||'','required maxlength="2000"')+
 sel('Категория','priority',TASK_PRIORITIES,isRequired(x)?'required':'optional')+sel('К какому уроку','lessonId',options,selected)+field('Общий дедлайн','due','date',x.due||(!id?chosen?.date||addDays(today(),1):''),'required')+
 '<div class="task-editor"><div class="section-head"><div><h3>Чек-лист <span id="taskItemCount"></span></h3><p>Одно ДЗ, несколько подпунктов.</p></div><button type="button" class="button soft compact" data-action="task-add-item">＋ Подпункт</button></div><div id="taskEditorItems">'+taskItems(x).map(taskEditorItem).join('')+'</div><p class="small muted">Если у подпункта нет своего дедлайна, он наследует общий.</p></div>'+
 '<label class="inline-check" id="taskSingleDone"><input type="checkbox" name="done" '+(x.done?'checked':'')+'> Выполнено</label>','task',id);
 if(id&&x.due)$('#f-due').dataset.custom='1';
 refreshTaskEditor();
}
function taskCompletion(old,next){
 const items=taskItems(next);next.done=items.length?items.every(i=>i.done):!!next.done;
 next.completedOn=next.done?(old?.done?(old.completedOn||''):today()):'';
 return next;
}
function saveEnhancedTask(form,x,id){
 let old=get(id)||{},items=[...form.querySelectorAll('[data-editor-id]')].map(el=>({
  id:el.dataset.editorId,text:el.querySelector('[data-editor-text]').value.trim(),due:el.querySelector('[data-editor-due]').value,done:el.querySelector('[data-editor-done]').checked
 }));
 if(!x.text.trim()||items.some(i=>!i.text)||items.length>40){toast('Заполни название и подпункты (не более 40).');return false}
 set(id||'task:'+uid(),taskCompletion(old,{...old,text:x.text.trim(),due:x.due,lessonId:x.lessonId||'',priority:x.priority==='optional'?'optional':'required',items,done:!!x.done}));
 return true;
}
function toggleHomework(x){
 let type=x.dataset.toggle;if(type!=='task'&&type!=='task-item')return false;
 let id=x.dataset.id,t=get(id);if(!t)return true;
 let items=taskItems(t).map(i=>type==='task'||i.id===x.dataset.itemId?{...i,done:x.checked}:i);
 set(id,taskCompletion(t,{...t,items,done:x.checked}));render();return true;
}
function enhancedHomeworkPage(){
 let a=homework(),notes=list('note').sort((a,b)=>b.date.localeCompare(a.date)),errors=list('error').sort((a,b)=>b.date.localeCompare(a.date)),required=a.filter(t=>!t.done&&isRequired(t)),optional=a.filter(t=>!t.done&&!isRequired(t)),done=a.filter(t=>t.done);
 return title('Домашняя работа','Обязательное, дополнительное и чек-листы к урокам.',btn('＋ Задание','new-task'))+card('Слова к следующей главе',prepSummary())+
 '<div class="grid2">'+card('Обязательное · '+required.length,required.length?required.map(taskRow).join(''):empty('Все обязательные задания выполнены.'))+card('По желанию · '+optional.length,optional.length?optional.map(taskRow).join(''):empty('Дополнительных заданий пока нет.'))+'</div>'+
 card('Выполнено · '+done.length,done.length?done.map(taskRow).join(''):empty('Пока пусто.'))+'<div class="grid2">'+noteCard('Заметки',notes,'note')+noteCard('Дневник ошибок',errors,'error')+'</div>';
}
// Shared activity records start now; rating or answering a word counts once per date.
function recordWordPractice(id,status=''){
 if(!WORD_MAP.has(id))return;
 let date=today(),rid='vocab:day-'+date,d=get(rid)||{date,words:[]},words=Array.isArray(d.words)?d.words:[];
 let known=Array.isArray(d.known)?d.known:[],addWord=!words.includes(id),addKnown=status==='known'&&!known.includes(id);if(addWord||addKnown)set(rid,{date,words:addWord?[...words,id]:words,known:addKnown?[...known,id]:known});
}
function practiceDays(){return list('vocab').filter(x=>x.id.startsWith('vocab:day-')&&Array.isArray(x.words)&&x.words.length&&/^\d{4}-\d{2}-\d{2}$/.test(x.date))}
function wordStreak(){
 let dates=new Set(practiceDays().map(x=>x.date)),d=today(),n=0;
 if(!dates.has(d))d=addDays(d,-1);
 while(dates.has(d)){n++;d=addDays(d,-1)}
 return n;
}
function homeworkStreak(){
 let a=homework().filter(t=>isRequired(t)&&(t.done||t.due&&t.due<today())).sort((a,b)=>(b.due||b.completedOn||'').localeCompare(a.due||a.completedOn||'')||a.id.localeCompare(b.id));
 let n=0;for(let t of a){if(!t.done)break;n++}return n;
}
function streakHTML(){let w=wordStreak(),h=homeworkStreak(),d=practiceDays().find(x=>x.date===today());return '<div class="study-streaks"><div class="streak-box"><span class="streak-icon">↗</span><div><b>'+w+'</b><small>дней со словами подряд</small></div></div><div class="streak-box"><span class="streak-icon">✓</span><div><b>'+h+'</b><small>обязательных ДЗ подряд</small></div></div></div><p class="small muted">'+(d?'Сегодня повторено: '+d.words.length+' слов.':'Оцени хотя бы одно слово сегодня, чтобы продлить серию.')+' Серия ДЗ считается по срокам; необязательные задания её не прерывают.</p>'}
function vocabTests(){return list('vocab').filter(x=>x.id.startsWith('vocab:quiz-')&&Number.isInteger(x.total)&&Number.isInteger(x.correct)).sort((a,b)=>(b.finishedAt||b.date).localeCompare(a.finishedAt||a.date))}
function monthStats(month){
 const tasks=homework(),days=practiceDays().filter(x=>x.date.startsWith(month)),words=new Set(days.flatMap(x=>x.words)),known=new Set(days.flatMap(x=>Array.isArray(x.known)?x.known:[]));
 return {lessons:completed().filter(l=>l.date?.startsWith(month)).length,required:tasks.filter(t=>t.done&&isRequired(t)&&t.completedOn?.startsWith(month)).length,optional:tasks.filter(t=>t.done&&!isRequired(t)&&t.completedOn?.startsWith(month)).length,words:words.size,known:known.size,days:days.length,cats:list('reward').filter(x=>x.claimedAt&&!isNaN(Date.parse(x.claimedAt))&&moscowDate(x.claimedAt).startsWith(month)).length,tests:vocabTests().filter(x=>x.date?.startsWith(month)).length,oldTasks:tasks.some(t=>t.done&&!t.completedOn)};
}
let reportMonth='';
function monthHTML(){
 let month=reportMonth||today().slice(0,7),a=monthStats(month);
 return '<label class="month-picker"><span>Месяц</span><input type="month" id="studyMonth" value="'+E(month)+'" min="2026-12" max="'+today().slice(0,7)+'"></label><div class="monthly-metrics">'+[[a.lessons,'Уроки'],[a.required,'Обязательные ДЗ'],[a.optional,'Дополнительные ДЗ'],[a.words,'Слова повторены'],[a.known,'Отмечено «запомнил»'],[a.days,'Дни со словами'],[a.cats,'Котики'],[a.tests,'Тесты словаря']].map(([n,t])=>'<div><b>'+n+'</b><small>'+t+'</small></div>').join('')+'</div><p class="small muted">Словарь и даты выполнения ДЗ учитываются с момента обновления.'+(a.oldTasks?' Старые задания без даты выполнения в подсчёт не входят.':'')+'</p>';
}
// Probability weighting holds the previous word out whenever possible.
function smartWordPick(rows,previous='',random=Math.random){
 const choices=rows.filter(w=>w.id!==previous);if(!choices.length)return rows[0]||null;
 const weights=choices.map(w=>({forgot:7,review:4,known:1}[wordData(w).status]||3)),sum=weights.reduce((a,b)=>a+b,0);let r=random()*sum;
 for(let i=0;i<choices.length;i++){r-=weights[i];if(r<0)return choices[i]}return choices.at(-1);
}
let studyTab='dictionary',quizRun=null,quizScope='learned',quizMode='ko',quizCount=10,quizFrom=1,quizTo=34;
function studyTabsHTML(){return '<div class="tabs study-tabs">'+[['dictionary','Словарь'],['quiz','Тест по словам'],['stats','Статистика']].map(([id,label])=>'<button class="tab '+(studyTab===id?'active':'')+'" data-action="study-tab" data-tab="'+id+'" aria-pressed="'+(studyTab===id)+'">'+label+'</button>').join('')+'</div>'}
function wordStats(rows){let a={known:0,review:0,forgot:0,unmarked:0,total:rows.length};for(let w of rows){let s=wordData(w).status;if(['known','review','forgot'].includes(s))a[s]++;else a.unmarked++}return a}
function statsBar(s){return '<div class="word-stat-bar" aria-label="'+s.known+' запомнено; '+s.review+' подучить; '+s.forgot+' не помню">'+['known','review','forgot','unmarked'].map(k=>'<i class="'+k+'" style="width:'+(s.total?s[k]/s.total*100:0)+'%"></i>').join('')+'</div>'}
function wordStatsHTML(){
 const all=wordStats(WORDS);
 return card('Весь словарь','<div class="vocab-stat-overview"><div class="vocab-stat-big"><b>'+percent(all.known,Math.max(1,all.total))+'%</b><span>запомнено · '+all.known+' / '+all.total+'</span></div>'+statsBar(all)+'<div class="stat-key"><span class="known">Запомнил '+all.known+'</span><span class="review">Подучить '+all.review+'</span><span class="forgot">Не помню '+all.forgot+'</span><span class="unmarked">Не оценено '+all.unmarked+'</span></div></div>')+
 [1,2].map(l=>{let rows=WORDS.filter(w=>w.level===l),s=wordStats(rows);
 return card(l+'급 · '+s.known+'/'+s.total+' запомнено','<div class="vocab-level-summary"><b>'+percent(s.known,Math.max(1,s.total))+'%</b>'+statsBar(s)+'</div><div class="chapter-stat-grid">'+WORD_CHAPTERS.filter(([level])=>level===l).map(([,n])=>{let a=wordStats(rows.filter(w=>wordSection(w)===n));return '<div class="chapter-stat"><div><b>Раздел '+n+'</b><span>'+(a.total?percent(a.known,a.total)+'%':'Нет списка')+'</span></div>'+(a.total?statsBar(a)+'<small>'+a.known+' / '+a.total+' · подучить '+a.review+' · не помню '+a.forgot+'</small>':'<small>Слова ещё не добавлены</small>')+'</div>'}).join('')+'</div>')}).join('');
}
function quizNorm(s){return String(s).toLowerCase().replace(/\s+/g,' ').replace(/[.,;!?]+$/,'').trim()}
function shuffleQuiz(a,random=Math.random){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function quizRows(){return wordScopeRows(quizScope,quizFrom,quizTo)}
function quizPrompt(w,mode){return mode==='ru'?wordTranslation(w):w.ko}
function quizAnswer(w,mode){return mode==='ru'?w.ko:wordTranslation(w)}
function similarQuiz(a,b){a=quizNorm(a);b=quizNorm(b);return a===b||(Math.min(a.length,b.length)>2&&(a.includes(b)||b.includes(a)))}
function createQuiz(rows,mode,count,random=Math.random){
 let used=new Set(),questions=[];
 for(let w of shuffleQuiz(rows,random)){
  let prompt=quizPrompt(w,mode),answer=quizAnswer(w,mode),key=quizNorm(prompt);if(!key||!answer||used.has(key))continue;
  let choices=[answer],candidates=shuffleQuiz(rows.filter(v=>v.id!==w.id),random).sort((a,b)=>Number(b.pos===w.pos)-Number(a.pos===w.pos));
  for(let v of candidates){
   let q=quizPrompt(v,mode),a=quizAnswer(v,mode);
   if(!a||similarQuiz(q,prompt)||choices.some(c=>similarQuiz(c,a)))continue;
   choices.push(a);if(choices.length===4)break;
  }
  if(choices.length<2)continue;
  used.add(key);questions.push({id:w.id,prompt,answer,options:shuffleQuiz(choices,random),selected:null,answered:false});
  if(questions.length>=count)break;
 }
 return questions;
}
function startQuiz(){
 let questions=createQuiz(quizRows(),quizMode,quizCount);
 if(!questions.length){toast('Слишком мало разных слов для теста. Выбери более широкий диапазон.');return}
 quizRun={questions,index:0,finished:false,mode:quizMode,scope:quizScope,from:quizFrom,to:quizTo,count:quizCount};render();
}
function quizChoose(i){
 let q=quizRun?.questions[quizRun.index];if(!q||q.answered||quizRun.finished)return;
 if(i!==-1&&(!Number.isInteger(i)||i<0||i>=q.options.length))return;
 q.selected=i===-1?'':q.options[i];q.answered=true;q.correct=q.selected===q.answer;recordWordPractice(q.id);render();
}
function quizNext(){
 let run=quizRun,q=run?.questions[run.index];if(!q?.answered||run.finished)return;
 if(run.index<run.questions.length-1){run.index++;render();return}
 run.finished=true;let correct=run.questions.filter(q=>q.correct).length,total=run.questions.length;
 set('vocab:quiz-'+uid(),{date:today(),finishedAt:new Date().toISOString(),correct,total,mode:run.mode,scope:run.scope,from:run.from,to:run.to,wrong:run.questions.filter(q=>!q.correct).map(q=>q.id)});
 render();toast('Результат теста сохранён');
}
function quizHistoryHTML(){
 let a=vocabTests().slice(0,10);
 return card('Последние тесты',a.length?a.map(t=>'<div class="item-row"><div class="item-main"><b>'+fmt(t.date)+' · '+(t.mode==='ru'?'Рус → кор':'Кор → рус')+'</b><small>'+E(WORD_SCOPES.find(([s])=>s===t.scope)?.[1]||'Словарь')+'</small></div>'+pill(t.correct+' / '+t.total,percent(t.correct,t.total)>=80?'green':'yellow')+'</div>').join(''):empty('Здесь появятся результаты завершённых тестов.'));
}
function quizHTML(){
 let run=quizRun;
 if(run?.finished){
  let correct=run.questions.filter(q=>q.correct).length,total=run.questions.length,errors=run.questions.filter(q=>!q.correct);
  return card('Тест завершён','<div class="quiz-result"><strong>'+correct+' / '+total+'</strong><p>'+percent(correct,total)+'% правильных ответов</p></div>'+ (errors.length?'<h3>Что повторить</h3><div class="quiz-errors">'+errors.map(q=>'<div><b>'+E(q.prompt)+'</b><span>'+E(q.answer)+'</span></div>').join('')+'</div>':'<div class="notice green">Все ответы правильные!</div>')+btn('Новый тест','quiz-reset','main'))+quizHistoryHTML();
 }
 if(run){
  let q=run.questions[run.index],answered=q.answered;
  return card('Словарный тест','<div class="quiz-top"><span>Вопрос '+(run.index+1)+' из '+run.questions.length+'</span>'+btn('Закончить','quiz-cancel','light compact')+'</div>'+progress(run.index+(answered?1:0),run.questions.length)+'<div class="quiz-prompt">'+E(q.prompt)+'</div><div class="quiz-options">'+q.options.map((s,i)=>'<button type="button" class="quiz-option '+(answered?s===q.answer?'right':s===q.selected?'wrong':'':'')+'" data-action="quiz-answer" data-i="'+i+'" '+(answered?'disabled':'')+'><span class="quiz-letter">'+String.fromCharCode(65+i)+'</span><span>'+E(s)+'</span>'+(answered&&s===q.answer?'<b>✓</b>':'')+'</button>').join('')+'</div>'+
  (answered?'<div class="quiz-feedback '+(q.correct?'correct':'incorrect')+'">'+(q.correct?'Правильно!':'Правильный ответ: '+E(q.answer))+'</div><div class="row-actions">'+btn(run.index===run.questions.length-1?'Результат':'Следующее →','quiz-next','main')+'</div>':btn('Не знаю','quiz-answer','light compact','data-i="-1"')));
 }
 let pool=quizRows();return card('Настроить тест','<div class="vocab-filters quiz-filters"><label>Набор<select id="quizScope">'+wordOptions(WORD_SCOPES,quizScope)+'</select></label><label>Направление<select id="quizMode">'+wordOptions(WORD_MODES.filter(([s])=>s!=='both'),quizMode)+'</select></label><label>Вопросов<select id="quizCount">'+wordOptions([['10','10'],['20','20'],['30','30']],String(quizCount))+'</select></label></div>'+
 (quizScope==='range'?wordRangeSelect('quiz',quizFrom,quizTo):'')+'<p class="muted small">'+pool.length+' слов в выборке. Тест с вариантами ответа; при маленьком наборе вопросов будет меньше.</p>'+btn('Начать тест','quiz-start','main',pool.length<2?'disabled':''))+quizHistoryHTML();
}
function enhancedAction(a,id,b){
 switch(a){
 case 'theme-choice':if(THEME_CHOICES.some(([v])=>v===b.dataset.themeId)){pref('theme',b.dataset.themeId);applyTheme();render()}return true;
 case 'task-add-item':{let list=$('#taskEditorItems');if(list&&list.children.length<40){list.insertAdjacentHTML('beforeend',taskEditorItem());refreshTaskEditor();list.lastElementChild?.querySelector('[data-editor-text]')?.focus()}return true}
 case 'task-remove-item':b.closest('[data-editor-id]')?.remove();refreshTaskEditor();return true;
 case 'study-tab':if(['dictionary','quiz','stats'].includes(b.dataset.tab)){studyTab=b.dataset.tab;render()}return true;
 case 'vocab-prepare':studyTab='dictionary';return false;
 case 'quiz-start':startQuiz();return true;
 case 'quiz-answer':quizChoose(Number(b.dataset.i));return true;
 case 'quiz-next':quizNext();return true;
 case 'quiz-reset':quizRun=null;render();return true;
 case 'quiz-cancel':if(confirm('Прервать тест? Незавершённый результат не сохранится.')){quizRun=null;render()}return true;
 default:return false;
 }
}
function enhancedChange(x){
 switch(x.id){
 case 'studyMonth':if(/^\d{4}-\d{2}$/.test(x.value)){reportMonth=x.value;render()}return true;
 case 'quizScope':quizScope=x.value;render();return true;
 case 'quizMode':quizMode=x.value;render();return true;
 case 'quizCount':quizCount=Number(x.value);render();return true;
 case 'quizFrom':quizFrom=Number(x.value);render();return true;
 case 'quizTo':quizTo=Number(x.value);render();return true;
 case 'dailyOrder':pref('dailyOrder',x.value);chooseDaily();render();return true;
 default:return toggleHomework(x);
 }
}
function validExtraVocabImport(id,x){
 const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
 if(/^vocab:day-\d{4}-\d{2}-\d{2}$/.test(id))return date(x.date)&&id==='vocab:day-'+x.date&&Array.isArray(x.words)&&x.words.length<=WORDS.length&&x.words.every(w=>WORD_MAP.has(w))&&(!x.known||Array.isArray(x.known)&&x.known.length<=WORDS.length&&x.known.every(w=>WORD_MAP.has(w)));
 if(id.startsWith('vocab:quiz-'))return date(x.date)&&Number.isInteger(x.total)&&x.total>=1&&x.total<=30&&Number.isInteger(x.correct)&&x.correct>=0&&x.correct<=x.total&&['ko','ru'].includes(x.mode)&&typeof x.finishedAt==='string'&&Array.isArray(x.wrong)&&x.wrong.every(w=>WORD_MAP.has(w));
 return false;
}
function validNewTaskImport(x){return (!x.priority||['required','optional'].includes(x.priority))&&(!('items'in x)||Array.isArray(x.items)&&x.items.length<=40&&new Set(x.items.map(i=>i?.id)).size===x.items.length&&x.items.every(i=>i&&typeof i.id==='string'&&i.id.length<=100&&typeof i.text==='string'&&i.text.length<=500&&typeof i.done==='boolean'&&(!i.due||typeof i.due==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(i.due))))}
function mergeDailyActivity(id,remote){
 const local=db.records[id];
 if(!id.startsWith('vocab:day-')||!Array.isArray(local?.data?.words)||!Array.isArray(remote?.data?.words)||local.data.date!==remote.data.date)return false;
 let words=[...new Set([...remote.data.words,...local.data.words])],remoteKnown=Array.isArray(remote.data.known)?remote.data.known:[],localKnown=Array.isArray(local.data.known)?local.data.known:[],known=[...new Set([...remoteKnown,...localKnown])],dirty=words.length>new Set(remote.data.words).size||known.length>new Set(remoteKnown).size;
 db.records[id]={data:{date:local.data.date,words,known},rev:remote.version,dirty,changed:Math.max(Date.now(),(local.changed||0)+1)};
 delete conflicts[id];if(dirty)queueSync(100);return true;
}
