'use strict';
function localIso(iso,z){return new Date(Date.parse(iso)+(z==='Asia/Seoul'?9:3)*3600000).toISOString().slice(0,16)}
function moscowDate(iso){return localIso(iso,'Europe/Moscow').slice(0,10)}
function scheduledLessons(){
 const a=lessons().filter(l=>!l.done&&l.date),legacy=get('schedule:next');
 if(legacy?.iso)a.push({id:'schedule:next',kind:'book',section:Math.min(18,contiguous()+1),sub:'none',date:moscowDate(legacy.iso),iso:legacy.iso,title:legacy.title,done:false});
 return a.sort((a,b)=>(a.iso||a.date+'T23:59').localeCompare(b.iso||b.date+'T23:59'));
}
function plannedNext(){let a=scheduledLessons();return a.find(l=>l.iso?Date.parse(l.iso)>=Date.now():l.date>=today())||a.at(-1)||null}
function lessonLabel(l){return l.title||((labels[l.kind]||'Урок')+(l.section?' · раздел '+l.section:''))}
function linkedTasks(id){return homework().filter(t=>t.lessonId===id)}
function lessonHomeworkHTML(id){let a=linkedTasks(id);return a.length?'<div class="linked-tasks">'+a.map(taskRow).join('')+'</div>':'<p class="small muted">К этому уроку пока не прикреплено ДЗ.</p>'}
function lessonAttrs(id){return 'data-id="'+E(id)+'"'}
function plannedEventHTML(){let n=nextEvent();if(!n)return empty('Следующее занятие пока не назначено.')+'<div class="row-actions" style="margin-top:12px">'+btn('＋ Назначить','schedule','soft')+'</div>';
 let z=db.prefs.zone||'Europe/Moscow',dd=n.iso?new Intl.DateTimeFormat('ru-RU',{timeZone:z,day:'numeric'}).format(new Date(n.iso)):n.date.slice(8),mm=n.iso?new Intl.DateTimeFormat('ru-RU',{timeZone:z,month:'short'}).format(new Date(n.iso)):fmtShort(n.date);
 return '<div class="event"><div class="date-tile"><b>'+dd+'</b><span>'+mm+'</span></div><div><b>'+E(lessonLabel(n))+'</b><small>'+(n.iso?'Москва: '+eventTime(n.iso,'Europe/Moscow')+'<br>Корея: '+eventTime(n.iso,'Asia/Seoul'):fmt(n.date)+' · время не назначено')+'</small></div></div><div class="row-actions">'+btn('Изменить','schedule','light compact',lessonAttrs(n.id))+btn('＋ Назначить ещё','schedule','soft compact')+'</div>'+lessonHomeworkHTML(n.id);
}
function deadlineTaskRow(t){
 let l=scheduledLessons().find(x=>x.id===t.lessonId)||get(t.lessonId||''),overdue=!t.done&&t.due&&t.due<today(),due=t.due?'Дедлайн: '+fmt(t.due):'Дедлайн не назначен';
 return '<div class="item-row '+(t.done?'done':'')+'"><input class="check" type="checkbox" aria-label="'+E(t.text)+'" data-toggle="task" '+lessonAttrs(t.id)+' '+(t.done?'checked':'')+'><div class="item-main"><b>'+E(t.text)+'</b><small class="'+(overdue?'deadline-overdue':'task-deadline')+'">'+E(due)+(overdue?' · просрочено':'')+'</small>'+(l?.date?'<small>К уроку '+fmt(l.date)+'</small>':'')+'</div><button class="icon-btn" data-action="edit-task" '+lessonAttrs(t.id)+' title="Изменить">✎</button></div>';
}
function plannedCalendar(){
 let idx=clamp(Number(db.prefs.scenario)||0,0,2),plan=plans[idx],scheduled=scheduledLessons(),done=[...lessons(),...scheduled.filter(l=>l.id==='schedule:next')].sort((a,b)=>Number(b.done)-Number(a.done)||a.date.localeCompare(b.date)||a.id.localeCompare(b.id)),used=new Set();
 const slotTokens=new Map(plan.flatMap((week,w)=>week.map((t,j)=>[idx+':'+w+':'+j,tokenInfo(t)])));
 const matches=(l,p)=>l.kind===p.kind&&(!p.section||Number(l.section)===p.section);
 const held=new Set(done.filter(l=>slotTokens.has(l.slot)&&matches(l,slotTokens.get(l.slot))).map(l=>l.id));
 let weeks=plan.map((week,w)=>{
  let s=weekStart(w),e=weekEnd(w),curr=today()>=s&&today()<=e;
  return '<div class="week '+(curr?'current':'')+'"><div class="week-date">'+fmtShort(s)+' – '+fmtShort(e)+'<small>'+(curr?'● Текущая неделя':'Неделя '+(w+1))+'</small></div><div class="week-lessons">'+week.map((t,j)=>{
   let p=tokenInfo(t),slot=idx+':'+w+':'+j,match=done.find(l=>!used.has(l.id)&&l.slot===slot&&matches(l,p))||done.find(l=>!used.has(l.id)&&!held.has(l.id)&&matches(l,p));
   if(match)used.add(match.id);
   const date=curr?today():s,attrs='data-token="'+t+'" data-date="'+date+'" data-slot="'+slot+'"';
   return '<div class="plan-slot"><button class="lesson-chip '+(match?.done?'done ':match?'scheduled ':'')+'kind-'+p.kind+'" data-action="'+(match?(match.id==='schedule:next'?'schedule':'edit-lesson'):'plan-lesson')+'" '+(match?lessonAttrs(match.id):attrs)+'><span class="square">'+(match?.done?'✓':match?'◷':'□')+'</span><span>'+labels[p.kind]+' '+(p.section||'')+(match?'<small>'+(match.iso?eventTime(match.iso,db.prefs.zone||'Europe/Moscow'):fmtShort(match.date))+(match.done?' · проведено':' · назначено')+'</small>':'')+'</span></button>'+
   (!match?'<button class="plan-time-link" data-action="schedule-slot" '+attrs+'>Назначить время</button>':match.done?'':'<button class="plan-time-link" data-action="schedule" '+lessonAttrs(match.id)+'>Изменить время</button>')+'</div>';
  }).join('')+'</div></div>';
 }).join('');
 let upcoming=scheduled.length?scheduled.map(l=>'<div class="planned-lesson"><div class="section-head"><div><h3>'+E(lessonLabel(l))+'</h3><p>'+(l.iso?'Москва: '+eventTime(l.iso,'Europe/Moscow')+' · Корея: '+eventTime(l.iso,'Asia/Seoul'):fmt(l.date)+' · время не назначено')+'</p></div><div class="row-actions">'+btn('Изменить','schedule','light compact',lessonAttrs(l.id))+(l.id!=='schedule:next'?btn('Отметить','edit-lesson','soft compact',lessonAttrs(l.id)):'')+'</div></div>'+lessonHomeworkHTML(l.id)+btn('＋ ДЗ к уроку','new-task','soft compact',lessonAttrs(l.id))+'</div>').join(''):empty('Пока нет занятий с выбранной датой.');
 return title('Календарь подготовки','Выбирай реальные даты занятий, не меняя сценарий.',btn('＋ Урок','new-lesson'))+
 '<section class="card"><div class="section-head"><div><h2 style="margin:0">Назначенные занятия</h2><p>Фактические даты и задания к ним.</p></div>'+btn('＋ Назначить','schedule','main compact')+'</div>'+upcoming+'</section><section class="card"><div class="section-head"><div><h2 style="margin:0">Пройденные разделы</h2><p>Отметьте каждый подраздел, когда материал освоен.</p></div>'+pill(unitCount()+'/18','green')+'</div>'+unitsHTML()+'<div style="margin-top:16px">'+prepSummary()+'</div></section><section class="card full"><h2>Расписание по сценариям</h2><div class="tabs">'+SC.map((s,i)=>'<button class="tab '+(i===idx?'active':'')+'" data-action="change-plan" data-i="'+i+'">'+s.name+'</button>').join('')+'</div><div class="weeks">'+weeks+'<div class="week"><div class="week-date">10–14 мая</div><div>'+pill('Резерв','yellow')+'</div></div><div class="week"><div class="week-date">15 мая</div><div>'+pill('Экзамен TOPIK I','green')+'</div></div></div><p class="muted small">Недели — ориентир сценария; назначенная дата показана на карточке урока. При переключении сценария фактические даты и задания сохраняются.</p></section>';
}
function plannedLessonModal(x={},id=''){
 let zone=x.zone||db.prefs.zone||'Europe/Moscow',local=x.iso?localIso(x.iso,zone):'';
 modal(id?'Редактировать занятие':'Добавить занятие',hidden(id)+'<input type="hidden" name="slot" value="'+E(x.slot||'')+'">'+field('Дата','date','date',local?local.slice(0,10):x.date||today(),'required')+field('Время (если назначено)','time','time',local?local.slice(11,16):'')+sel('Часовой пояс','zone',[['Europe/Moscow','Москва (UTC+3)'],['Asia/Seoul','Корея (UTC+9)']],zone)+sel('Тип занятия','kind',Object.entries(labels),x.kind||'book')+'<div id="lessonSection" class="form-grid">'+sel('Раздел','section',Array.from({length:15},(_,i)=>[i+4,'Раздел '+(i+4)]),x.section||Math.min(18,contiguous()+1))+sel('Подраздел','sub',[['none','Не указывать'],['.1','X.1'],['.2','X.2'],['both','Оба / повторение']],x.sub||'none')+'</div><label class="inline-check" id="finishSub"><input type="checkbox" name="finish"> Отметить выбранный подраздел освоенным</label>'+textArea('Комментарий','note',x.note||'')+'<label class="inline-check"><input name="done" type="checkbox" '+(x.done!==false?'checked':'')+'> Занятие проведено</label>','lesson',id);lessonKind();
}
function plannedTaskModal(x={},id='',linkedId=''){
 let n=nextEvent(),lid=x.lessonId??linkedId??'',selected=lid||(!id?n?.id||'':''),options=[['','Без привязки к уроку'],...scheduledLessons().map(l=>[l.id,fmtShort(l.date)+' · '+lessonLabel(l)])];
 if(selected&&!options.some(([v])=>v===selected)){let l=get(selected);if(l?.date)options.push([selected,fmtShort(l.date)+' · '+lessonLabel(l)]);else selected=''}
 let chosen=scheduledLessons().find(l=>l.id===selected)||get(selected);
 modal(id?'Изменить домашнее задание':'Новое домашнее задание',hidden(id)+textArea('Отдельное задание','text',x.text||'','required maxlength="2000"')+sel('К какому уроку', 'lessonId',options,selected)+field('Дедлайн задания','due','date',x.due||(!id?chosen?.date||addDays(today(),1):''),'required')+'<label class="inline-check"><input type="checkbox" name="done" '+(x.done?'checked':'')+'> Выполнено</label>','task',id);
 if(id&&x.due)$('#f-due').dataset.custom='1';
}
function plannedScheduleModal(id='',initial={}){
 let x=(!id?initial:id==='schedule:next'?scheduledLessons().find(l=>l.id===id):get(id))||{},zone=x.zone||db.prefs.zone||'Europe/Moscow',d=x.iso?localIso(x.iso,zone):(x.date||today())+'T18:00';
 modal(id?'Изменить время урока':'Назначить занятие',hidden(id)+'<input type="hidden" name="slot" value="'+E(x.slot||'')+'">'+field('Название','title','text',x.title||'','placeholder="Корейский язык" maxlength="150"')+field('Дата и время','when','datetime-local',d,'required')+sel('Время указано в часовом поясе','zone',[['Europe/Moscow','Москва (UTC+3)'],['Asia/Seoul','Корея (UTC+9)']],zone)+sel('Тип занятия','kind',Object.entries(labels),x.kind||'book')+field('Раздел (для учебника и бенчмарка)','section','number',x.section||Math.min(18,contiguous()+1),'min="4" max="18" required')+'<label class="inline-check"><input type="checkbox" name="attach" checked> Прикрепить активные задания без назначенного урока (индивидуальные дедлайны сохраняются)</label>','schedule',id);
}
function saveScheduled(x,id){
 let iso=new Date(x.when+':00'+(x.zone==='Asia/Seoul'?'+09:00':'+03:00')).toISOString(),date=moscowDate(iso),oldId=id,old=id==='schedule:next'?{}:get(id)||{},section=['book','benchmark'].includes(x.kind)?Number(x.section):0;
 id=id&&id!=='schedule:next'?id:'lesson:'+uid();
 set(id,{...old,iso,date,zone:x.zone,title:x.title.trim(),kind:x.kind,section,sub:old.sub||'none',note:old.note||'',done:false,slot:x.slot||old.slot||''});
 if(oldId==='schedule:next')del(oldId);
 for(const t of homework()){if((oldId==='schedule:next'&&t.lessonId===oldId)||(x.attach&&!t.done&&!t.lessonId)){let {id:tid,...value}=t;set(tid,{...value,lessonId:id,due:t.due||date})}}
 pref('zone',x.zone);
}
function saveLessonDetails(x,id,kind,section,sub){let old=get(id)||{},iso=x.time?new Date(x.date+'T'+x.time+':00'+(x.zone==='Asia/Seoul'?'+09:00':'+03:00')).toISOString():'';set(id,{...old,date:iso?moscowDate(iso):x.date,iso,zone:x.zone,slot:x.slot||old.slot||'',kind,section,sub,note:x.note.trim(),done:!!x.done})}
function detachLessonTasks(id){if(id?.startsWith('lesson:')||id==='schedule:next')for(let t of linkedTasks(id)){let {id:tid,...v}=t;set(tid,{...v,lessonId:''})}}
function adjustTaskDeadline(x){if(x.id==='f-lessonId'){let l=scheduledLessons().find(l=>l.id===x.value)||get(x.value);if(l?.date){let due=$('#f-due');if(due&&!due.dataset.custom)due.value=l.date}return true}if(x.id==='f-due'){x.dataset.custom='1';return true}return false}
