"use strict";

  async function renderHome(){
    if(!teacherActive()){renderPupil();return;}
    state.route='teacher-home';state.dataInSettings=false;
    await ClassDB.setMeta('lastMode','teacher');
    const classItem=selectedClass();
    applyClassTheme(classItem);
    const counts=await attentionCounts(classItem?.id);
    const own=classItem?.isOwn;
    const support=isSupportClass(classItem);
    const dashboard=await dashboardHtml(counts);
    const rosterCount=classItem?(await rosterForClass(classItem.id)).length:0;
    const rosterPrompt=!rosterCount?`<section class="panel start-here"><h2>次にすること：児童を登録</h2><p>まだ名簿がありません。先に児童の氏名を登録すると、宿題・メモ・評価を使えるようになります。</p><button type="button" class="button primary" id="home-open-roster">児童を登録する</button></section>`:'';
    app.innerHTML=`<div class="app-shell">
      ${headerHtml('教師用ホーム','',true)}
      <main class="page">
        ${rolloverNoticeHtml()}
        ${backupNoticeHtml()}
        ${onboardingBannerHtml()}
        ${state.classes.length>1?`<nav class="class-tabs compact-class-tabs" aria-label="クラス選択">${state.classes.map(item=>`<button type="button" class="class-tab" data-class-id="${item.id}" aria-pressed="${item.id===state.selectedClassId}"><span class="class-tab-dot" style="--tab-color:${esc(item.color||'#397257')}"></span>${esc(item.name)}${item.id===state.selectedClassId?'<small>操作中</small>':''}</button>`).join('')}</nav>`:''}
        ${dashboard}
        ${rosterPrompt}
        <h2 class="home-section-title">今日よく使う</h2>
        <section class="tools-main ${!own&&!support?'limited':'core-tools'}">
          ${!own&&!support?`${toolHtml('assessment','A','ノート評価',0,true)}${toolHtml('records','記','児童の記録',counts.memo)}${toolHtml('occasional','▤','提出物',counts.occasional)}${toolHtml('tests','テ','小テスト',0)}${toolHtml('grades','点','成績管理',0)}`:`
          ${support?toolHtml('records','記','児童の記録',counts.memo,true):toolHtml('daily','✓','毎日の宿題',counts.daily,true)}
          ${support?toolHtml('daily','✓','毎日の宿題',counts.daily):toolHtml('weekly','▣','週宿題',counts.weekly)}
          ${support?toolHtml('weekly','▣','週宿題',counts.weekly):toolHtml('records','記','児童の記録',counts.memo)}
          ${toolHtml('certificate','☆','ミニ賞状',0)}
          ${toolHtml('assessment','A','ノート評価',0)}`}
        </section>
        ${own||support?`<h2 class="home-section-title home-section-title-secondary">その他の記録・管理</h2><section class="tools-sub">
          ${toolHtml('occasional','▤','提出物',counts.occasional)}
          ${toolHtml('tests','テ','小テスト',0)}
          ${own?toolHtml('seating','▦','席替え',0):''}
          ${toolHtml('grades','点','成績管理',0)}
          ${own?toolHtml('reports','文','所見素材',0):''}
        </section>`:''}
        <div class="home-footer"><button type="button" class="button primary" id="pupil-mode">児童用の提出画面</button></div>
      </main>${teacherFooter('home')}</div>`;
    document.querySelectorAll('[data-class-id]').forEach(button=>button.addEventListener('click',()=>navigateSafely(async()=>{await selectClassForWork(button.dataset.classId);renderHome();})));
    document.querySelectorAll('[data-tool]').forEach(button=>button.addEventListener('click',()=>openTool(button.dataset.tool)));
    document.querySelectorAll('[data-footer-tool]').forEach(button=>button.addEventListener('click',()=>openFooterItem(button.dataset.footerTool)));
    document.getElementById('pupil-mode').addEventListener('click',()=>renderPupil('all'));
    document.getElementById('home-open-roster')?.addEventListener('click',()=>openSettingsPage('classes',{classSettingsView:'roster'}));
    wireOnboardingStop();
    wireCommonHeader('home');
    document.getElementById('start-rollover')?.addEventListener('click',renderYearRollover);
    document.getElementById('backup-from-home')?.addEventListener('click',openDataManagement);document.getElementById('backup-later')?.addEventListener('click',async()=>{const until=new Date(Date.now()+7*86400000).toISOString();state.backupDismissedUntil=until;await ClassDB.setMeta('backupDismissedUntil',until);renderHome();});
    if(!state.migrationPromptShown&&!await ClassDB.getMeta('lastLegacyMigration',null)){const legacy=LegacyMigration.fromStorage();if(legacy.length){state.migrationPromptShown=true;openDialog(`<h2>以前の形式のデータが見つかりました</h2><p>${legacy.length}件のデータ群があります。内容と移行先を確認してから一括移行できます。</p><div class="dialog-actions"><button type="button" class="button" id="legacy-prompt-later">後で</button><button type="button" class="button primary" id="legacy-prompt-review">内容を確認</button></div>`);document.getElementById('legacy-prompt-later').addEventListener('click',requestDialogClose);document.getElementById('legacy-prompt-review').addEventListener('click',()=>{closeDialog();openLegacyMigrationReview(legacy);});}}
    if(!dialog.open)maybePromptWeeklyCreation('teacher');
  }

  function connectionStatusHtml(){return`<span class="connection-chip ${navigator.onLine?'online':'offline'}" id="connection-chip" ${navigator.onLine?'hidden':''}><span></span>オフライン・端末保存</span>`;}
  function saveStatusHtml(){const synced=state.lastSyncAt?`この端末への前回取込 ${new Date(state.lastSyncAt).toLocaleDateString('ja-JP',{month:'numeric',day:'numeric'})}`:'端末保存中・他端末からの取込なし';return`<span class="save-status-chip" title="記録はこの端末に自動保存されます。${state.lastSyncAt?`この端末への前回取込：${new Date(state.lastSyncAt).toLocaleString('ja-JP')}。相手端末の状態は確認できません。`:'他端末のファイルをこの端末へ取り込んだ記録はありません。'}">● ${esc(synced)}</span>`;}
  function headerHtml(subtitle,actions='',homeActive=false,teacherControls=true){const classItem=selectedClass();if(!teacherControls)return `<header class="app-header pupil-header"><h1 class="pupil-header-title">${esc(pupilClassName(classItem))}${subtitle?`　${esc(subtitle)}`:''}</h1><div class="header-actions">${actions}${connectionStatusHtml()}</div></header>`;const context=`<div class="header-context"><button type="button" class="class-context-button" data-current-class title="現在のクラスを確認・変更"><span class="class-context-dot"></span><span><small>現在のクラス</small><strong>${esc(classItem?.name||'クラス未設定')}</strong></span><span aria-hidden="true">⌄</span></button></div>`,menu=`<button type="button" class="header-button home-menu-button" data-home-menu aria-label="やりたいことから選ぶ" title="やりたいことから選ぶ"><span aria-hidden="true">☰</span></button>`,brand=`<button type="button" class="app-title brand-home" data-common-home title="教師用ホームへ戻る">クラス支援ツール</button>`,common=`<button type="button" class="header-button home-button ${homeActive?'active':''}" data-common-home aria-current="${homeActive?'page':'false'}" title="教師用ホームへ戻る"><span aria-hidden="true">⌂</span> ホーム</button><button type="button" class="header-button" data-common-settings title="設定を開く">⚙ 設定</button><button type="button" class="header-button header-icon" data-context-help aria-label="この画面の使い方" title="この画面の使い方">?</button>`;return `<header class="app-header">${menu}<div class="brand-block">${brand}<div class="app-subtitle">${esc(state.year?.label||'')}　${esc(subtitle)}</div>${context}${saveStatusHtml()}${connectionStatusHtml()}</div><div class="header-actions">${common}${actions}</div></header>`;}

  function openHomeMenu(){
    const classItem=selectedClass(),own=classItem?.isOwn,support=isSupportClass(classItem),tasks=[],managementTasks=[];
    if(own||support)tasks.push(['daily','毎日の宿題','今日の提出を確認']);
    if(own||support)tasks.push(['weekly','週宿題','今週分の提出を確認']);
    tasks.push(['records','児童の記録','メモと行動の○を記録'],['assessment','ノート評価','ノートをすばやく評価'],['certificate','ミニ賞状','渡した児童を記録'],['occasional','提出物','書類などの提出を確認'],['tests','小テスト','漢字・計算テストを直接入力']);
    managementTasks.push(['grades','成績管理','紙テスト取込と成績一覧']);
    if(own)managementTasks.push(['seating','席替え','条件を設定して席替え'],['reports','所見素材','記録から素材を作成']);
    document.getElementById('home-menu-drawer')?.remove();document.getElementById('home-menu-backdrop')?.remove();
    const previous=document.activeElement,backdrop=document.createElement('button'),drawer=document.createElement('aside');backdrop.id='home-menu-backdrop';backdrop.className='home-menu-backdrop';backdrop.type='button';backdrop.setAttribute('aria-label','メニューを閉じる');drawer.id='home-menu-drawer';drawer.className='home-menu-drawer';drawer.setAttribute('role','dialog');drawer.setAttribute('aria-modal','true');drawer.setAttribute('aria-label','やりたいことから選ぶ');drawer.innerHTML=`<div class="home-menu-head"><div><small>操作中</small><h2>${esc(classItem?.name||'クラス未設定')}</h2></div><button type="button" class="header-button header-icon" data-home-menu-close aria-label="閉じる">×</button></div><p class="muted small">毎日の記録は中央・下部メニューから開けます。ここでは、記録の確認と準備・集計をまとめています。</p><h3 class="home-menu-heading">記録する</h3><nav class="home-menu-list" aria-label="記録する">${tasks.map(([id,label,description])=>`<button type="button" data-home-menu-tool="${id}"><span class="tool-icon" aria-hidden="true">${featureIcon(id)}</span><span><strong>${esc(label)}</strong><small>${esc(description)}</small></span><b>›</b></button>`).join('')}</nav>${managementTasks.length?`<div class="home-menu-section"><h3>準備・集計（ときどき）</h3><nav class="home-menu-list" aria-label="準備と集計">${managementTasks.map(([id,label,description])=>`<button type="button" data-home-menu-tool="${id}"><span class="tool-icon" aria-hidden="true">${featureIcon(id)}</span><span><strong>${esc(label)}</strong><small>${esc(description)}</small></span><b>›</b></button>`).join('')}</nav></div>`:''}<div class="home-menu-section"><h3>設定・児童用画面</h3><button type="button" data-home-menu-settings="classes"><span>👥</span><span><strong>クラス・児童</strong><small>クラスや名簿を変更</small></span><b>›</b></button><button type="button" data-home-menu-settings="appearance"><span>◐</span><span><strong>画面と操作</strong><small>表示と下部メニューを変更</small></span><b>›</b></button><button type="button" data-home-menu-settings="data"><span>⇄</span><span><strong>データと安全</strong><small>同期、保存、年度、PIN</small></span><b>›</b></button><button type="button" data-home-menu-pupil><span>☝</span><span><strong>児童用の提出画面</strong><small>児童に操作してもらう</small></span><b>›</b></button></div>`;
    const classSettings=drawer.querySelector('[data-home-menu-settings="classes"]'),operationSettings=drawer.querySelector('[data-home-menu-settings="appearance"]'),safetySettings=drawer.querySelector('[data-home-menu-settings="data"]');if(classSettings)classSettings.querySelector('strong').textContent='クラスと児童';if(operationSettings){operationSettings.dataset.homeMenuSettings='operation';operationSettings.querySelector('strong').textContent='画面と操作';operationSettings.querySelector('small').textContent='表示と下部メニューを変更';}if(safetySettings){safetySettings.dataset.homeMenuSettings='safety';safetySettings.querySelector('strong').textContent='データと安全';safetySettings.querySelector('small').textContent='同期、保存、年度、PIN';}
    const close=()=>{document.removeEventListener('keydown',onKey);backdrop.remove();drawer.remove();previous?.focus?.();},onKey=event=>{if(event.key==='Escape'){close();return;}if(event.key==='Tab'){const focusable=[...drawer.querySelectorAll('button')],first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};document.body.append(backdrop,drawer);document.addEventListener('keydown',onKey);requestAnimationFrame(()=>{backdrop.classList.add('open');drawer.classList.add('open');drawer.querySelector('[data-home-menu-close]').focus();});backdrop.addEventListener('click',close);drawer.querySelector('[data-home-menu-close]').addEventListener('click',close);drawer.querySelectorAll('[data-home-menu-tool]').forEach(button=>button.addEventListener('click',()=>{const tool=button.dataset.homeMenuTool;close();openTool(tool);}));drawer.querySelectorAll('[data-home-menu-settings]').forEach(button=>button.addEventListener('click',()=>{state.settingsTab=button.dataset.homeMenuSettings;state.classSettingsView='list';close();renderSettings();}));drawer.querySelector('[data-home-menu-pupil]').addEventListener('click',()=>{close();renderPupil('all');});
  }
  function updateConnectionStatus(){const chip=document.getElementById('connection-chip');if(!chip)return;chip.hidden=navigator.onLine;chip.className=`connection-chip ${navigator.onLine?'online':'offline'}`;chip.innerHTML='<span></span>オフライン・端末保存';}
  function wireCommonHeader(helpKey='home'){
    document.querySelector('[data-home-menu]')?.addEventListener('click',openHomeMenu);
    document.querySelectorAll('[data-common-home]').forEach(button=>button.addEventListener('click',()=>navigateSafely(renderHome)));
    const settingsButton=document.querySelector('[data-common-settings]');if(state.route==='teacher-settings'){settingsButton?.classList.add('settings-active');settingsButton?.setAttribute('aria-current','page');}
    settingsButton?.addEventListener('click',()=>navigateSafely(()=>openSettingsPage('guide')));
    document.querySelector('[data-context-help]')?.addEventListener('click',()=>openContextHelp(helpKey));
    document.querySelector('[data-current-class]')?.addEventListener('click',openClassSwitcher);
    applyTheme();
  }
  async function selectClassForWork(classId){
    if(!state.classes.some(item=>item.id===classId)||classId===state.selectedClassId)return;
    state.selectedClassId=classId;
    state.rosterDraft=[];state.rosterLoadedForClassId=null;state.toolDraft={};
    state.pupilDate=null;state.pupilWeeklyId=null;state.pupilOccasionalId=null;
    await ClassDB.setMeta('selectedClassId',state.selectedClassId);
  }

  function openClassSwitcher(){openDialog(`<h2>操作するクラスを選択</h2><p class="muted">選んだクラスが、以後の記録先になります。</p><div class="class-switch-list">${state.classes.map(item=>`<button type="button" class="class-switch-option" data-switch-class="${item.id}" aria-pressed="${item.id===state.selectedClassId}"><span class="class-tab-dot" style="--tab-color:${esc(item.color||'#397257')}"></span><span><strong>${esc(item.name)}</strong><small>${item.isOwn?'自分のクラス':'担当クラス'}・${isSupportClass(item)?'個別支援級':'一般級'}</small></span>${item.id===state.selectedClassId?'<b>選択中</b>':''}</button>`).join('')}</div><div class="dialog-actions"><button type="button" class="button" id="class-switch-close">閉じる</button></div>`);document.getElementById('class-switch-close').addEventListener('click',requestDialogClose);document.querySelectorAll('[data-switch-class]').forEach(button=>button.addEventListener('click',()=>navigateSafely(async()=>{await selectClassForWork(button.dataset.switchClass);closeDialog();renderHome();})));}
  function openContextHelp(key){const topic=HELP_TOPICS[key]||HELP_TOPICS.home,related={daily:['宿題表示の設定','appearance'],weekly:['クラス・児童設定','classes'],memo:['入力候補・タグ設定','tags'],certificate:['賞状タグの設定','tags'],assessment:['記録教科の設定','classes'],occasional:['クラス・児童設定','classes'],seating:['クラス・児童設定','classes'],appearance:['表示・アイコン設定','appearance']}[key];document.getElementById('context-help-drawer')?.remove();document.getElementById('help-drawer-backdrop')?.remove();const previous=document.activeElement,backdrop=document.createElement('button'),drawer=document.createElement('aside');backdrop.id='help-drawer-backdrop';backdrop.className='help-drawer-backdrop';backdrop.type='button';backdrop.setAttribute('aria-label','ヘルプを閉じる');drawer.id='context-help-drawer';drawer.className='help-drawer';drawer.setAttribute('role','dialog');drawer.setAttribute('aria-modal','true');drawer.setAttribute('aria-label','この画面の使い方');drawer.innerHTML=`<div class="help-drawer-head"><h2>${esc(topic[0])}</h2><button type="button" class="header-button header-icon" data-help-close aria-label="閉じる">×</button></div><h3>できること</h3><p>${esc(topic[1])}</p><h3>最初の操作</h3><p>${esc(topic[2])}</p>${topic[3]?.length?`<h3>迷ったとき</h3><ol class="help-steps">${topic[3].map(item=>`<li>${esc(item)}</li>`).join('')}</ol>`:''}<div class="button-row section">${related?`<button type="button" class="button primary" data-related-settings>${esc(related[0])}</button>`:''}<button type="button" class="button" data-full-help>ヘルプ・FAQで探す</button></div>`;const close=()=>{document.removeEventListener('keydown',onKey);backdrop.remove();drawer.remove();previous?.focus?.();},onKey=event=>{if(event.key==='Escape')close();if(event.key==='Tab'){const focusable=[...drawer.querySelectorAll('button,[href],input,select,textarea')],first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};document.body.append(backdrop,drawer);document.addEventListener('keydown',onKey);requestAnimationFrame(()=>{backdrop.classList.add('open');drawer.classList.add('open');drawer.querySelector('[data-help-close]').focus();});backdrop.addEventListener('click',close);drawer.querySelector('[data-help-close]').addEventListener('click',close);drawer.querySelector('[data-related-settings]')?.addEventListener('click',()=>{close();state.settingsTab=related[1];state.classSettingsView='list';renderSettings();});drawer.querySelector('[data-full-help]').addEventListener('click',()=>{close();if(key==='pupil')requireTeacher(renderHelp);else renderHelp();});}
  function toolHtml(id,_icon,name,count=0,daily=false){return `<button type="button" class="tool${daily?' daily':''}" data-tool="${id}" title="${esc(name)}を開く">${count?`<span class="count-badge" aria-label="対応が必要な児童 ${count}人"><small>要対応</small>${count}人</span>`:''}<span class="tool-icon" aria-hidden="true">${featureIcon(id)}</span><span>${name}</span></button>`;}
  function operationTipHtml(summary,detail){return `<details class="operation-tip" ${state.informationMode==='detailed'?'open':''}><summary>${esc(summary)}</summary><p>${esc(detail)}</p></details>`;}
  function homeworkUtilitiesHtml({helpKey,tapDetail,settingsSummary,settingsHtml}){return `<section class="panel homework-utilities">${operationTipHtml('児童カードの押し方',tapDetail)}<details class="homework-utility-settings"><summary>${esc(settingsSummary)}</summary>${settingsHtml}</details><div class="homework-help-row"><button type="button" class="button" data-page-purpose-help="${esc(helpKey)}">この画面の詳しい使い方</button></div></section>`;}
  function submissionSummaryHtml(counts={}){const items=[['submitted','✓ 提出'],['forgotten','! 忘れた'],['partialForgotten','△ 一部忘れた'],['absent','— 欠席'],['accommodated','— 欠席後・対象外'],['unsubmitted','— 未提出']].filter(([key])=>Object.prototype.hasOwnProperty.call(counts,key));return`<div class="summary-row status-summary teacher-status-summary" role="status" aria-label="提出状況の集計">${items.map(([key,label])=>`<span class="summary-${key==='partialForgotten'?'partial':key}">${label} <strong>${Number(counts[key])||0}</strong></span>`).join('')}</div>`;}
  async function dashboardHtml(counts){const items=[['毎日の宿題',counts.daily],['週宿題',counts.weekly],['提出物',counts.occasional],['児童メモ',counts.memo]].filter(item=>item[1]>0);const summary=items.length?items.map(([label,count])=>`${label} ${count}人`).join('　／　'):'要対応はありません';const sync=state.lastSyncAt?`この端末への前回取込 ${new Date(state.lastSyncAt).toLocaleDateString('ja-JP',{month:'numeric',day:'numeric'})}`:'端末保存中・他端末からの取込なし';return`<section class="dashboard attention-dashboard"><div class="dashboard-primary"><strong>今日の確認</strong><span>${esc(summary)}</span></div><small class="dashboard-save-status">${esc(sync)}</small></section>`;}
  function backupNoticeHtml(){const last=state.lastBackupAt?new Date(state.lastBackupAt).getTime():0;const dismissed=state.backupDismissedUntil?new Date(state.backupDismissedUntil).getTime():0;const due=!last||Date.now()-last>=30*86400000;if(!due||Date.now()<dismissed)return'';return`<div class="notice"><div><strong>暗号化バックアップの時期です</strong><div class="row-meta">${last?'前回から1か月以上経過しています。':'最初のバックアップを保存してください。'}</div></div><div class="button-row"><button type="button" class="button" id="backup-later">後で</button><button type="button" class="button primary" id="backup-from-home">バックアップ</button></div></div>`;}
  function rolloverNoticeHtml(){if(!rolloverDue())return'';return`<div class="notice rollover-notice"><div><strong>${schoolYear()}年度への切り替えが必要です</strong><div class="row-meta">現在は${esc(state.year.label)}のままです。案内は切り替えるまで表示されます。</div></div><button type="button" class="button primary" id="start-rollover">新年度へ切り替える</button></div>`;}

  const PUPIL_OVERVIEW_OPTIONS=[['daily','今週の毎日の宿題の忘れ'],['weekly','今週の週宿題の未提出'],['occasional','回収中の提出物の未提出'],['monthly','この1か月の忘れ回数'],['reward','条件達成アイコン']];
  function pupilOverviewOptionsHtml(prefix){return`<div class="pupil-overview-options">${PUPIL_OVERVIEW_OPTIONS.map(([key,label])=>`<label class="check-row"><input type="checkbox" id="${prefix}-${key}" ${state.pupilOverviewVisibility[key]?'checked':''}> ${label}</label>`).join('')}</div><p class="muted small">毎日の宿題・週宿題・提出物を外すと、「一覧」のお知らせと児童用の該当タブの両方から隠れます。1か月の忘れ回数／提出回数・達成アイコンも同じ設定で隠せます。</p>`;}
  function readPupilOverviewOptions(prefix){return Object.fromEntries(PUPIL_OVERVIEW_OPTIONS.map(([key])=>[key,document.getElementById(`${prefix}-${key}`).checked]));}
  async function savePupilOverviewOptions(options){state.pupilOverviewVisibility={...state.pupilOverviewVisibility,...options};state.showMonthlyForgotten=state.pupilOverviewVisibility.monthly;await ClassDB.setMeta('pupilOverviewVisibility',state.pupilOverviewVisibility);await ClassDB.setMeta('showMonthlyForgotten',state.showMonthlyForgotten);}

  async function openTool(tool){
    if(tool==='memo')state.toolDraft.recordsMode='memo';
    if(tool==='behavior'||tool==='records'){
      const draft=state.toolDraft.behavior;
      if(tool==='behavior'||state.toolDraft.recordsMode==='behavior'){
        state.toolDraft.recordsMode='behavior';
        if(draft){draft.categoryId=null;draft.view='input';}
      }
    }
    const routes={daily:renderTeacherDaily,weekly:renderWeekly,certificate:renderCertificates,records:renderStudentRecords,memo:renderStudentRecords,behavior:renderStudentRecords,assessment:renderNotebook,tests:renderTests,grades:renderGradebook,occasional:renderOccasional,support:renderStudentRecords,reports:renderReports,seating:renderSeating};
    if(rolloverDue()&&!state.rolloverContinue&&['daily','weekly','certificate','records','memo','behavior','assessment','tests','grades','occasional','support'].includes(tool)){confirmOldYearContinuation(()=>openTool(tool));return;}
    if(['daily','weekly','certificate','records','memo','behavior','assessment','tests','grades','occasional','support','reports','seating'].includes(tool)&&!(await rosterForClass(selectedClass()?.id)).length){openSettingsPage('classes',{classSettingsView:'roster'});showToast('先に名簿を登録してください');return;}
    if(tool==='daily'&&state.onboardingStep===3)await setOnboardingStep(4);
    if(routes[tool])routes[tool]();else showToast('この機能は次の実装段階で追加します');
  }

  function openFooterItem(item){if(item==='settings'){openSettingsPage('guide');return;}openTool(item);}

  function confirmOldYearContinuation(onContinue){
    openDialog(`<h2>年度を確認してください</h2><p>現在は${esc(state.year.label)}です。${schoolYear()}年度へ切り替えずに記録を続けますか。</p><p class="muted">「一時継続」は、このアプリを閉じるまで有効です。ホームの切替案内は残ります。</p><div class="dialog-actions"><button type="button" class="button" id="rollover-temporary">一時継続</button><button type="button" class="button primary" id="rollover-now">新年度へ切り替える</button></div>`);
    document.getElementById('rollover-temporary').addEventListener('click',()=>{state.rolloverContinue=true;closeDialog();onContinue();});
    document.getElementById('rollover-now').addEventListener('click',()=>{closeDialog();renderYearRollover();});
  }

  function teacherToolShell(title,body,actions=''){
    const key=state.activeTool||state.route.replace('teacher-','');
    const compactPurposeKeys=['daily','weekly','records','certificate','assessment','tests','grades','occasional','reports','seating','data'];const purpose=compactPurposeKeys.includes(key)?'':pagePurposeHtml(pagePurposeFor(key,title));
    return friendlyTerms(`<div class="app-shell">${headerHtml(title,actions)}<main class="page" data-page-key="${esc(key)}">${onboardingBannerHtml()}${purpose}<div class="page-content" data-page-content="${esc(key)}">${body}</div></main>${key==='student'?'':teacherFooter(key)}</div>`);
  }

  function pagePurposeHtml({title,purpose,scope='現在のクラス',saveState='日常の記録は端末内へ自動保存',helpKey=state.activeTool||'home'}={}){
    return `<section class="page-purpose" aria-label="この画面の目的と保存状態"><div><p class="page-purpose-kicker">${esc(scope)}</p><h1>${esc(title||'')}</h1><p class="page-purpose-description">${esc(purpose||'')}</p></div><div class="page-purpose-status"><span class="status-pill good">${esc(saveState)}</span><button type="button" class="button page-purpose-help" data-page-purpose-help="${esc(helpKey)}">この画面の使い方</button></div></section>`;
  }

  function wirePagePurposeHelp(target=document){target.querySelectorAll('[data-page-purpose-help]').forEach(button=>button.addEventListener('click',()=>openContextHelp(button.dataset.pagePurposeHelp)));}

  function pagePurposeFor(key,title){
    const purposes={daily:'今日の提出状況を児童ごとに記録します。',weekly:'週ごとの宿題の提出状況を確認・記録します。',certificate:'ミニ賞状を渡した記録を残します。',records:'児童の成長や行動を記録します。',assessment:'ノート評価を3観点で記録します。',tests:'小テストの得点を児童ごとに記録します。',grades:'紙テスト・小テスト・ノート評価を成績検討用にまとめて確認します。',occasional:'家庭から集める提出物の状況を確認します。',support:'個別支援級の学習記録を残します。',reports:'所見の根拠になる記録を確認します。',seating:'座席と配慮条件を整えます。',data:'同期・ファイル保存・復元を目的別に行います。'};
    const scope=key==='data'?'年度・全クラス共通':selectedClass()?.name||'現在のクラス';
    const saveStates={data:'操作前に対象と結果を確認します',tests:'入力内容は「保存」で確定'};
    const saveState=saveStates[key]||'記録は端末内へ自動保存';
    return{title,purpose:purposes[key]||'この画面で必要な操作を行います。',scope,saveState,helpKey:key};
  }

  function wireTeacherCardRoles(root=document){
    const content=root.querySelector('.page-content');if(!content)return;
    content.querySelectorAll(':scope > .panel, :scope > details.panel').forEach(card=>{
      card.classList.add('teacher-content-card');
      if(card.classList.contains('danger-zone'))card.dataset.cardRole='危険操作';
      else if(card.matches('.notice,.dashboard,.summary-row'))card.dataset.cardRole='状態';
    });
  }
  function wireTeacherInputPattern(root=document){
    root.querySelectorAll('.roster-view-controls,.manual-quiz-toolbar').forEach(control=>{control.classList.add('teacher-input-pattern');control.setAttribute('data-input-pattern','児童を選ぶ → 入力する → 自動保存');});
    root.querySelectorAll('[data-teacher-order],[data-quiz-order]').forEach(button=>button.classList.add('input-pattern-order'));
    root.querySelectorAll('[data-quiz-mode]').forEach(button=>button.classList.add('input-pattern-mode'));
    root.querySelectorAll('.teacher-student-grid,.manual-quiz-grid').forEach(grid=>grid.classList.add('teacher-input-grid'));
  }

  function activeToolRenderer(){return{daily:renderTeacherDaily,weekly:renderWeekly,certificate:renderCertificates,records:renderStudentRecords,memo:renderStudentRecords,behavior:renderStudentRecords,assessment:renderNotebook,tests:renderTests,grades:renderGradebook,occasional:renderOccasional,support:renderStudentRecords,reports:renderReports,seating:renderSeating}[state.activeTool]||renderHome;}
  function openPrintPreview({title,caption='',content,returnAction=activeToolRenderer(),documentClass='',pageOrientation='landscape'}){
    document.body.classList.add('print-preview-active');
    document.getElementById('print-page-orientation')?.remove();const pageStyle=document.createElement('style');pageStyle.id='print-page-orientation';pageStyle.textContent=`@page{size:A4 ${pageOrientation==='portrait'?'portrait':'landscape'};margin:${pageOrientation==='portrait'?'10mm':'8mm'}}`;document.head.append(pageStyle);
    app.innerHTML=`<div class="print-preview-shell"><header class="print-preview-toolbar"><div><strong>印刷プレビュー</strong><span>操作部分は印刷されません</span></div><div class="button-row"><button type="button" class="button" id="print-preview-back">戻る</button><button type="button" class="button primary" id="print-preview-print">印刷する</button></div></header><main class="print-document ${esc(documentClass)}"><h1>${esc(title)}</h1>${caption?`<p class="print-caption">${esc(caption)}</p>`:''}${content}</main></div>`;
    const close=()=>{document.body.classList.remove('print-preview-active');pageStyle.remove();returnAction();};
    document.getElementById('print-preview-back').addEventListener('click',close);
    document.getElementById('print-preview-print').addEventListener('click',()=>window.print());
  }

  function teacherFooter(active){const allowed=normalizeFooterLayout(state.footerLayout);return`<nav class="teacher-footer" aria-label="日常機能" style="--footer-count:${allowed.length}">${allowed.map(id=>`<button type="button" data-footer-tool="${id}" aria-current="${active===id?'page':'false'}" title="${footerLabel(id)}へ切り替える"><span>${featureIcon(id)}</span>${footerLabel(id)}</button>`).join('')}</nav>`;}
  function wireToolHome(){const key=state.activeTool||state.route.replace('teacher-','');wireTeacherCardRoles();wireTeacherInputPattern();wireCommonHeader(key);wireOnboardingStop();wirePagePurposeHelp();document.querySelector('[data-breadcrumb-home]')?.addEventListener('click',()=>navigateSafely(renderHome));document.querySelectorAll('[data-footer-tool]').forEach(button=>button.addEventListener('click',()=>navigateSafely(()=>openFooterItem(button.dataset.footerTool))));}

  function activeSeatGridTemplate(classItem){const cols=Math.max(1,Number(classItem?.activeSeatCols)||6),aisles=new Set((classItem?.activeSeatAisleAfterColumns||[]).map(Number)),tracks=[];for(let column=1;column<=cols;column++){tracks.push('minmax(0,1fr)');if(column<cols&&aisles.has(column))tracks.push('var(--teacher-aisle-track,minmax(18px,.25fr))');}return tracks.join(' ');}
  function seatSnapshotGridTemplate(snapshot){const cols=Math.max(1,Number(snapshot?.cols)||6),aisles=new Set((snapshot?.aisles||[]).map(Number)),tracks=[];for(let column=1;column<=cols;column++){tracks.push('minmax(0,1fr)');if(column<cols&&aisles.has(column))tracks.push('var(--teacher-aisle-track,minmax(18px,.25fr))');}return tracks.join(' ');}
  function seatSnapshotRows(snapshot,roster){const layout=Array.isArray(snapshot?.layout)?snapshot.layout:[];if(!layout.length)return{cells:roster,extras:[]};const byId=new Map(roster.map(row=>[row.student.id,row])),placed=new Set(layout.filter(Boolean));return{cells:layout.map(id=>id?byId.get(id)||null:null),extras:roster.filter(row=>!placed.has(row.student.id))};}
  function submissionExempt(row){return Boolean(row?.enrollment?.submissionExempt);}
  function subjectExempt(row,subject){return Boolean(subject&&Array.isArray(row?.enrollment?.excludedSubjects)&&row.enrollment.excludedSubjects.includes(subject));}

  async function teacherRosterCards(classId,records=[],options={}){
    const orderMode=options.orderMode||'seat';const roster=await rosterForClass(classId,orderMode==='seat',options.atDate||null);
    const byStudent=new Map(records.map(item=>[item.studentId,item]));
    const needsMemo=options.showMemoDate!==false,allRecords=needsMemo?(options.allRecords||await ClassDB.getAllByIndex('records','classId',classId)):[];
    const lastMemo=new Map();
    if(needsMemo)allRecords.filter(item=>item.type==='memo'&&normalRecord(item)).forEach(item=>{if(!lastMemo.has(item.studentId)||lastMemo.get(item.studentId)<item.date)lastMemo.set(item.studentId,item.date);});
    const card=row=>{
      if(options.seatOnly?.(row)){
        const attendanceNumber=orderMode==='number'&&row.enrollment.number!==null&&row.enrollment.number!==undefined&&row.enrollment.number!==''
          ? `<span class="student-number" aria-label="出席番号${esc(row.enrollment.number)}">${esc(row.enrollment.number)}</span>`
          : '';
        return `<article class="teacher-student-card exchange-seat-only" aria-label="${esc(row.student.name)}"><div class="student-main"><strong>${attendanceNumber}${esc(row.student.name)}</strong></div></article>`;
      }
      const record=byStudent.get(row.student.id);
      const status=options.status?.(record,row)||'';
      const statusClass=options.statusClass?.(record,row)||'';
      const extra=options.extra?.(record,row)||'';
      const attendanceNumber=orderMode==='number'&&row.enrollment.number!==null&&row.enrollment.number!==undefined&&row.enrollment.number!==''
        ? `<span class="student-number" aria-label="出席番号${esc(row.enrollment.number)}">${esc(row.enrollment.number)}</span>`
        : '';
      const memoDate=lastMemo.get(row.student.id),showDetails=options.showDetails!==false,showMemoDate=options.showMemoDate!==false;
      const footerItems=[];
      if(showMemoDate)footerItems.push(memoDate?`<span title="最後のメモ：${esc(jpDate(memoDate))}">メモ ${esc(slashDate(memoDate))}</span>`:'<span></span>');
      if(showDetails)footerItems.push(`<button type="button" class="detail-button" data-student-detail="${row.student.id}" aria-label="${esc(row.student.name)}の詳細">詳細</button>`);
      const footer=footerItems.length?`<div class="student-card-footer">${footerItems.join('')}</div>`:'';
      return `<article class="teacher-student-card ${esc(statusClass)}${feedbackClass(row.student.id)}"><button type="button" class="student-main" data-tool-student="${row.student.id}"><strong>${attendanceNumber}${esc(row.student.name)}</strong>${status?`<span>${esc(status)}</span>`:''}${extra}</button>${footer}</article>`;
    };
    const classItem=state.classes.find(item=>item.id===classId),snapshot=options.seatSnapshot,useSnapshot=Boolean(snapshot?.layout?.length),useShape=orderMode==='seat'&&(useSnapshot||options.preserveSeatShape&&classItem?.activeSeatLayout?.length);let body='';let style='';
    if(useSnapshot){const{cells,extras}=seatSnapshotRows(snapshot,roster),cols=Math.max(1,Number(snapshot.cols)||6),aisles=new Set((snapshot.aisles||[]).map(Number));body=cells.map((row,index)=>{const cell=row?card(row):'<div class="teacher-student-card grid-empty"><span>空席</span></div>',column=index%cols+1;return cell+(column<cols&&aisles.has(column)?'<div class="teacher-seat-aisle" aria-hidden="true"></div>':'');}).join('')+extras.map(card).join('');style=` style="grid-template-columns:${seatSnapshotGridTemplate(snapshot)}"`;
    } else if(useShape){const byId=new Map(roster.map(row=>[row.student.id,row])),cols=Math.max(1,Number(classItem.activeSeatCols)||6),aisles=new Set((classItem.activeSeatAisleAfterColumns||[]).map(Number));body=classItem.activeSeatLayout.map((id,index)=>{const cell=id&&byId.has(id)?card(byId.get(id)):'<div class="teacher-student-card grid-empty"><span>空席</span></div>',column=index%cols+1;return cell+(column<cols&&aisles.has(column)?'<div class="teacher-seat-aisle" aria-hidden="true"></div>':'');}).join('');style=` style="grid-template-columns:${activeSeatGridTemplate(classItem)}"`;}
    else body=roster.map(card).join('');
    const autoCompact=roster.length>=30||Number(classItem?.activeSeatCols)>=7,compact=state.rosterDensity==='compact'||(state.rosterDensity==='auto'&&autoCompact);
    const grid=`<div class="roster-jump-wrap"><a class="button roster-jump" href="#teacher-roster-list">児童一覧へ移動 ↓</a></div><section id="teacher-roster-list" class="teacher-student-grid ${useShape?'seat-shaped ':''}${compact?'compact-roster':''}"${style}>${body}</section>`;
    return grid;
  }

  function teacherOrderMode(){return state.toolDraft.teacherOrderMode||'seat';}
  function teacherOrderControlHtml(){const mode=teacherOrderMode();return `<div class="roster-view-controls"><span class="view-control-label">並び方</span><div class="order-toggle" aria-label="児童の並び方"><button type="button" data-teacher-order="seat" aria-pressed="${mode==='seat'}">座席順</button><button type="button" data-teacher-order="number" aria-pressed="${mode==='number'}">出席番号順</button></div></div>`;}
  function wireTeacherOrder(render){document.querySelectorAll('[data-teacher-order]').forEach(button=>button.addEventListener('click',()=>{state.toolDraft.teacherOrderMode=button.dataset.teacherOrder;render();}));}

  function wireStudentDetails(){document.querySelectorAll('[data-student-detail]').forEach(button=>button.addEventListener('click',event=>{event.stopPropagation();renderStudentOverview(button.dataset.studentDetail);}));}

  async function memoShortages(classItem,baseDate=today()){
    if(!isSupportClass(classItem))return[];const roster=await rosterForClass(classItem.id);const termStart=baseDate<=state.year.firstTermEnd?state.year.startDate:moveDate(state.year.firstTermEnd,1);const termEnd=baseDate<=state.year.firstTermEnd?state.year.firstTermEnd:state.year.endDate;
    const records=(await ClassDB.getAllByIndex('records','classId',classItem.id)).filter(item=>item.type==='memo'&&item.date>=termStart&&item.date<=termEnd&&normalRecord(item));
    return roster.map(row=>({student:row.student,subjects:studentSupportSubjects(row,classItem).filter(subject=>!records.some(record=>record.studentId===row.student.id&&record.subject===subject))})).filter(item=>item.subjects.length);
  }

  async function attentionCounts(classId){
    if(!classId)return{daily:0,weekly:0,occasional:0,memo:0,support:0};
    const records=(await ClassDB.getAllByIndex('records','classId',classId)).filter(normalRecord);
    const roster=await rosterForClass(classId);
    const activeRoster=roster.filter(row=>!submissionExempt(row)),activeStudentIds=activeRoster.map(row=>row.student.id);
    const excluded=await classDailyExclusions(classId,records),accommodation=dailyAccommodationData(records,excluded);
    const absentKeys=new Set(records.filter(record=>record.type==='attendanceDaily'&&record.status==='absent').map(record=>`${record.studentId}|${record.date}`)),priorForgotten=new Set(records.filter(record=>record.type==='dailyHomework'&&!excluded.has(record.date)&&!isDailyAccommodated(accommodation,record.studentId,record.date)&&record.date>=currentWeekStart()&&record.date<today()&&['forgotten','partialForgotten'].includes(record.status)&&!record.resolvedAt&&!record.deletedAt&&activeStudentIds.includes(record.studentId)&&!absentKeys.has(`${record.studentId}|${record.date}`)).map(record=>record.studentId));
    const weeklyOccurrences=records.filter(item=>item.type==='weeklyOccurrence'&&mondayOf(item.dueDate)===currentWeekStart()&&item.dueDate<=today()&&!item.deletedAt);
    const weeklySubmissions=new Set(records.filter(item=>item.type==='weeklySubmission'&&item.status==='submitted'&&!item.deletedAt).map(item=>`${item.occurrenceId}|${item.studentId}`));
    const weeklyAffected=activeStudentIds.filter(studentId=>weeklyOccurrences.some(item=>!weeklySubmissions.has(`${item.id}|${studentId}`))).length;
    const occasionalItems=records.filter(item=>item.type==='occasionalItem'&&!item.archived&&!item.deletedAt);
    const occasionalSubmissions=new Set(records.filter(item=>item.type==='occasionalSubmission'&&item.status==='submitted'&&!item.deletedAt).map(item=>`${item.itemId}|${item.studentId}`));
    const occasionalAffected=activeStudentIds.filter(studentId=>occasionalItems.some(item=>!occasionalSubmissions.has(`${item.id}|${studentId}`))).length;
    const classItem=state.classes.find(item=>item.id===classId);const memoAffected=(await memoShortages(classItem)).length;
    return{daily:priorForgotten.size,weekly:weeklyAffected,occasional:occasionalAffected,memo:memoAffected,support:0};
  }

  // Records are already scoped to one class. Derive exclusions without changing pupil records.
  function dailyExclusionReasons(records,periods,asOf){
    const reasons=new Map(), days=new Map(), absent=new Set();
    for(const r of records){
      if(!normalRecord(r))continue;
      if(r.type==='dailyHomeworkDay'&&r.excluded===true)reasons.set(r.date,'manual');
      if(r.type==='attendanceDaily'&&r.status==='absent')absent.add(r.date+'|'+r.studentId);
      if(r.type==='dailyHomework'&&r.date<asOf){
        if(!days.has(r.date))days.set(r.date,new Map());
        const day=days.get(r.date),untouched=(r.status==='forgotten'&&r.defaultForgotten===true||r.status==='unsubmitted'&&r.defaultUnsubmitted===true)&&!r.resolvedAt;
        if(r.status==='absent')absent.add(r.date+'|'+r.studentId);
        day.set(r.studentId,untouched&&day.get(r.studentId)!==false);
      }
    }
    for(const [date,day] of days){
      if(reasons.has(date))continue;
      const eligible=periods.filter(p=>!p.deletedAt&&!p.submissionExempt&&(!p.startDate||p.startDate<=date)&&(!p.endDate||p.endDate>=date)&&!absent.has(date+'|'+p.studentId));
      if(eligible.length&&eligible.every(p=>day.get(p.studentId)===true))reasons.set(date,'auto');
    }
    return reasons;
  }
  async function classDailyExclusions(classId,records){
    return dailyExclusionReasons(records,await ClassDB.getAllByIndex('enrollments','classId',classId),today());
  }
  // A pupil is not responsible for homework handed out while absent.  The
  // first recorded school/homework day after one or more absences is therefore
  // excluded unless a teacher explicitly restores the day to normal counting.
  function dailyAccommodationData(records,excluded=new Map(),asOf=today(),extraDates=[]){
    const normal=records.filter(normalRecord),targetDates=new Set(extraDates.filter(date=>date&&date<=asOf));
    normal.forEach(item=>{if(['dailyHomework','dailyHomeworkDay','attendanceDaily'].includes(item.type)&&item.date&&item.date<=asOf)targetDates.add(item.date);});
    const dates=[...targetDates].sort(),absences=new Set(normal.filter(item=>item.type==='attendanceDaily'&&item.status==='absent').map(item=>`${item.studentId}|${item.date}`)),dailyByKey=new Map(normal.filter(item=>item.type==='dailyHomework').map(item=>[`${item.studentId}|${item.date}`,item])),studentIds=new Set(normal.filter(item=>item.studentId).map(item=>item.studentId)),keys=new Set(),sources=new Map();
    for(const studentId of studentIds){let pendingAbsence=null;for(const date of dates){const key=`${studentId}|${date}`;if(absences.has(key)){pendingAbsence=date;continue;}if(excluded.has(date)||!pendingAbsence)continue;const record=dailyByKey.get(key);if(record?.absenceAccommodationOverride!=='include'){keys.add(key);sources.set(key,pendingAbsence);}pendingAbsence=null;}}
    return{keys,sources,targetDates:dates};
  }
  function isDailyAccommodated(accommodation,studentId,date){return Boolean(accommodation?.keys?.has(`${studentId}|${date}`));}
  function dailyExclusionText(reason){return reason==='manual'?'先生が集計から除外':'全員未入力のため集計対象外';}
  async function toggleDailyExclusion(classItem,date,wasManual){
    if(!teacherActive()||selectedClass()?.id!==classItem.id)return;
    const action=wasManual?'自動判定に戻す':'集計から除外する';
    if(!window.confirm(classItem.name+'・'+date+' の毎日の宿題を'+action+'操作です。児童の記録は残ります。続けますか？'))return;
    await ClassDB.put('records',{id:'dailyDay_'+classItem.id+'_'+date,classId:classItem.id,date,type:'dailyHomeworkDay',excluded:!wasManual});
    await renderTeacherDaily();
  }
  async function renderTeacherDaily(){
    if(!teacherActive()){renderPupil();return;}state.route='teacher-daily';state.activeTool='daily';
    const classItem=selectedClass();applyClassTheme(classItem);const date=state.toolDraft.teacherDailyDate||today();state.toolDraft.teacherDailyDate=date;
    const roster=await rosterForClass(classItem.id);let classRecords=(await ClassDB.getAllByIndex('records','classId',classItem.id)).filter(normalRecord);classRecords=await ensureTodayDailyHomeworkDefaults(classItem.id,date,roster,classRecords);const excluded=await classDailyExclusions(classItem.id,classRecords),accommodation=dailyAccommodationData(classRecords,excluded,date,[date]);const records=classRecords.filter(item=>item.type==='dailyHomework'&&item.date===date),attendance=classRecords.filter(item=>item.type==='attendanceDaily'&&item.date===date),attendanceMap=new Map(attendance.map(record=>[record.studentId,record])),absentKeys=new Set(classRecords.filter(item=>item.type==='attendanceDaily'&&item.status==='absent').map(item=>`${item.studentId}|${item.date}`));const priorForgotten=new Set(classRecords.filter(item=>item.type==='dailyHomework'&&!excluded.has(item.date)&&!isDailyAccommodated(accommodation,item.studentId,item.date)&&item.date>=currentWeekStart(date)&&item.date<date&&['forgotten','partialForgotten'].includes(item.status)&&!item.resolvedAt&&!absentKeys.has(`${item.studentId}|${item.date}`)).map(item=>item.studentId));const medalData=await homeworkMedalData(classItem.id,roster,classRecords);
    const totals={submitted:0,forgotten:0,partialForgotten:0,unsubmitted:0,absent:0,accommodated:0};const map=new Map(records.map(record=>[record.studentId,record])),visibleStatus=(record,row)=>isStudentAbsent(attendanceMap,row.student.id,record)?'absent':isDailyAccommodated(accommodation,row.student.id,date)?'accommodated':record?.status||'forgotten';roster.filter(row=>!submissionExempt(row)).forEach(row=>{const status=visibleStatus(map.get(row.student.id),row);totals[status]=(totals[status]||0)+1;});
    const labels={unconfirmed:'未確認',submitted:'提出',forgotten:'忘れた',partialForgotten:'一部忘れた',unsubmitted:'未提出',absent:'欠席',accommodated:'欠席後・対象外'};const cards=await teacherRosterCards(classItem.id,records,{allRecords:classRecords,orderMode:teacherOrderMode(),preserveSeatShape:true,atDate:date,seatOnly:row=>submissionExempt(row),status:(record,row)=>submissionExempt(row)?'':`${record?.defaultForgotten&&visibleStatus(record,row)==='forgotten'?'提出忘れ':labels[visibleStatus(record,row)]}${priorForgotten.has(row.student.id)?'・今週の要確認あり':''}${pupilStatusHidden(row)?'・児童用は状態非表示':''}`,statusClass:(record,row)=>{const status=visibleStatus(record,row);return submissionExempt(row)?'muted':status==='absent'?'absent':status==='accommodated'?'accommodated':record?.defaultForgotten&&status==='forgotten'?'default-forgotten':status==='forgotten'||priorForgotten.has(row.student.id)?'alert':status==='partialForgotten'?'warn':status==='submitted'?'good':'';},extra:(record,row)=>!submissionExempt(row)&&medalData.medals.has(row.student.id)?rewardIconHtml():''});
    const utilities=homeworkUtilitiesHtml({helpKey:'daily',tapDetail:'設定した初期状態から始まります。児童名を押すと、ワンタップで提出になります。前回の宿題に未解決の忘れがある場合だけ、前回分と今日の分を選ぶ画面が開きます。欠席は「出欠」タブまたは下の一括設定で記録します。',settingsSummary:'初期状態・欠席・勲章の設定',settingsHtml:`<label>毎日の宿題の初期状態<select id="daily-initial" class="select"><option value="forgotten">提出忘れ</option><option value="unsubmitted">未提出</option></select></label><p>これから作成する記録に適用します。どちらも名前を押すと提出になります。</p><p class="muted small">出欠は児童用の「出欠」タブで記録します。先生がまとめて直すときは、ここから設定します。</p><div class="button-row section"><button type="button" class="button" id="daily-absence-setting">欠席をまとめて設定</button><button type="button" class="button ${excluded.get(date)==='manual'?'':'danger subtle'}" id="daily-exclusion">${excluded.get(date)==='manual'?'自動判定に戻す':'この日の宿題を集計から除外'}</button></div><div class="medal-setting"><label for="homework-medal-limit">勲章を表示する条件</label><select class="select" id="homework-medal-limit">${[0,1,2,3,4,5].map(n=>`<option value="${n}" ${n===medalData.limit?'selected':''}>直近1か月の未解消の忘れ ${n}回以内</option>`).join('')}</select><span class="muted small">現在 ${medalData.medals.size}人に表示します。後から提出して解消した分は数えません。一部忘れたは解消するまで、対象記録がない児童は記録ができるまで表示しません。</span></div>`});
    app.innerHTML=teacherToolShell('毎日の宿題',`${pupilDateNav(date,'teacher-daily-prev','teacher-daily-next')}<section class="panel daily-guide"><div class="toolbar-line"><h1>毎日の宿題：提出状況</h1>${teacherOrderControlHtml()}</div>${excluded.has(date)?`<p role="status">${dailyExclusionText(excluded.get(date))}</p>`:submissionSummaryHtml(totals)}</section>${cards}${utilities}`);
    const initialSelect=document.getElementById('daily-initial');
    initialSelect.value=classItem.dailyInitialStatus||'forgotten';
    initialSelect.onchange=async()=>{
      initialSelect.disabled=true;
      try{
        const latest=await ClassDB.get('classes',classItem.id);
        const saved=await ClassDB.put('classes',{...latest,dailyInitialStatus:initialSelect.value});
        state.classes=state.classes.map(item=>item.id===saved.id?saved:item);
        showToast('初期状態を保存しました');
      }catch(error){initialSelect.value=classItem.dailyInitialStatus||'forgotten';showToast('保存できませんでした');}
      finally{initialSelect.disabled=false;}
    };
    document.getElementById('daily-exclusion').onclick=()=>toggleDailyExclusion(classItem,date,excluded.get(date)==='manual');
    wireToolHome();wireStudentDetails();wireTeacherOrder(renderTeacherDaily);document.getElementById('teacher-daily-prev').addEventListener('click',()=>{state.toolDraft.teacherDailyDate=moveDate(date,-1);renderTeacherDaily();});document.getElementById('teacher-daily-next').addEventListener('click',()=>{state.toolDraft.teacherDailyDate=moveDate(date,1);renderTeacherDaily();});document.getElementById('daily-absence-setting').addEventListener('click',()=>openDailyAbsenceDialog(date));document.getElementById('homework-medal-limit').addEventListener('change',async event=>{await ClassDB.setMeta('homeworkMedalLimit',Number(event.target.value));showToast('達成アイコンの条件を保存しました');renderTeacherDaily();});document.querySelectorAll('[data-tool-student]').forEach(button=>button.addEventListener('click',()=>{const row=roster.find(item=>item.student.id===button.dataset.toolStudent);if(row&&submissionExempt(row))return;handleDailyTap(button.dataset.toolStudent,date,'teacher');}));
  }

  async function ensureTodayDailyHomeworkDefaults(classId,date,roster,classRecords){
    if(!classId||date!==today())return classRecords;
    const attendanceMap=new Map(classRecords.filter(item=>item.type==='attendanceDaily'&&item.date===date).map(item=>[item.studentId,item]));
    const dailyMap=new Map(classRecords.filter(item=>item.type==='dailyHomework'&&item.date===date).map(item=>[item.studentId,item]));
    const excluded=await classDailyExclusions(classId,classRecords),accommodation=dailyAccommodationData(classRecords,excluded,date,[date]);
    const initialStatus=state.classes.find(item=>item.id===classId)?.dailyInitialStatus==='unsubmitted'?'unsubmitted':'forgotten';
    const timestamp=ClassDB.now(),deviceId=ClassDB.deviceId(),puts=[];
    for(const row of roster){
      if(submissionExempt(row)||attendanceMap.get(row.student.id)?.status==='absent'||isDailyAccommodated(accommodation,row.student.id,date))continue;
      const current=dailyMap.get(row.student.id);
      if(current&&current.status!=='unconfirmed')continue;
      const id=dailyHomeworkId(classId,date,row.student.id),record={...(current||{}),id,type:'dailyHomework',classId,studentId:row.student.id,date,status:initialStatus,defaultUnsubmitted:initialStatus==='unsubmitted',defaultForgotten:initialStatus==='forgotten',forgottenAt:initialStatus==='forgotten'?timestamp:null,partialForgottenAt:current?.partialForgottenAt||null,hadPartialForgotten:Boolean(current?.hadPartialForgotten),resolvedAt:null,createdAt:current?.createdAt||timestamp,updatedAt:timestamp,deviceId};
      puts.push(record);dailyMap.set(row.student.id,record);
    }
    if(!puts.length)return classRecords;
    await ClassDB.applyBatch({puts:{records:puts},deletes:{trash:puts.map(item=>`trash_${item.id}`)}});
    const replacements=new Map(puts.map(item=>[item.id,item]));
    return classRecords.filter(item=>!replacements.has(item.id)).concat(puts);
  }

  function renderDailyContext(mode){if(mode==='teacher')renderTeacherDaily();else renderPupil('daily');}

  async function renderPupil(tool=state.pupilTool||'daily'){
    if(typeof tool!=='string')tool=state.pupilTool||'daily';
    if(state.onboardingStep===4){await setOnboardingStep(0);showToast('初回の準備が完了しました');}
    state.route='pupil';state.pupilTool=tool;state.teacherUntil=0;state.sessionSecret=null;clearTimeout(state.lockTimer);await ClassDB.setMeta('lastMode','pupil');
    const classItem=selectedClass();applyClassTheme(classItem);
    const visible=state.pupilOverviewVisibility;if(tool!=='all'&&!visible[tool]&&tool!=='attendance')tool='all';state.pupilTool=tool;
    const pupilTabs=[['all',pupilText('一覧','みる'),''],['attendance',pupilText('出欠','しゅっけつ'),'pupil-attendance-tab'],...(visible.daily?[['daily',pupilText('毎日の宿題','きょうの しゅくだい'),'']]:[]),...(visible.weekly?[['weekly',pupilText('週宿題','こんしゅうの しゅくだい'),'']]:[]),...(visible.occasional?[['occasional',pupilText('提出物','ていしゅつぶつ'),'']]:[])],pupilScreenTitle={all:pupilText('提出を確認','だすもの'),attendance:pupilText('出欠','しゅっけつ'),daily:pupilText('毎日の宿題','きょうの しゅくだい'),weekly:pupilText('週宿題','こんしゅうの しゅくだい'),occasional:pupilText('提出物','ていしゅつぶつ')}[tool]||pupilText('提出を確認','だすもの'),nav=`<nav class="pupil-nav" data-tab-count="${pupilTabs.length}" style="--pupil-tab-columns:${pupilTabs.length===6?3:5}" aria-label="${esc(pupilText('児童用画面','じどうよう がめん'))}">${pupilTabs.map(([id,label,className])=>`<button type="button" class="${className}" data-pupil-tool="${id}" aria-selected="${tool===id}">${esc(label)}</button>`).join('')}</nav>`;
    app.innerHTML=`<div class="app-shell pupil-screen ${state.pupilKanaMode?'pupil-kana-mode':''}">${headerHtml(pupilScreenTitle,`<button type="button" class="header-button header-icon" id="teacher-entry" aria-label="先生用画面を開く" title="先生用画面を開く">⚙</button>`,false,false)}<main class="page">${nav}<div id="pupil-content"></div></main></div>`;
    document.getElementById('teacher-entry').addEventListener('click',()=>requireTeacher(()=>{if(!restoreLockedDialog())renderHome();}));
    document.querySelectorAll('[data-pupil-tool]').forEach(button=>button.addEventListener('click',()=>renderPupil(button.dataset.pupilTool)));
    if(tool==='all')await renderPupilAll();
    if(tool==='attendance')await renderPupilAttendance();
    if(tool==='daily')await renderPupilDaily();
    if(tool==='weekly'){await renderPupilWeekly();await injectWeeklyDeadlineNotice();}
    if(tool==='occasional')await renderPupilOccasional();
    if(!dialog.open)maybePromptWeeklyCreation('pupil');
  }

  function dailyForgottenWeight(record){if(record?.resolvedAt)return 0;return record?.status==='forgotten'?1:record?.status==='partialForgotten'?.5:0;}
  function normalizeHomeworkMedalLimit(value){const number=Number(value);return Number.isFinite(number)?Math.min(5,Math.max(0,Math.round(number))):0;}
  function homeworkMedalEligible(studentId,counts,partialStudents,recordCounts,limit){return(recordCounts.get(studentId)||0)>0&&!partialStudents.has(studentId)&&(counts.get(studentId)||0)<=limit;}
  async function homeworkMedalData(classId,providedRoster=null,providedAll=null){const roster=(providedRoster||await rosterForClass(classId)).filter(row=>!submissionExempt(row)),allowed=new Set(roster.map(row=>row.student.id)),all=(providedAll||await ClassDB.getAllByIndex('records','classId',classId)).filter(normalRecord),excluded=await classDailyExclusions(classId,all),accommodation=dailyAccommodationData(all,excluded),absentKeys=new Set(all.filter(item=>item.type==='attendanceDaily'&&item.status==='absent').map(item=>`${item.studentId}|${item.date}`)),records=all.filter(item=>item.type==='dailyHomework'&&!excluded.has(item.date)&&!isDailyAccommodated(accommodation,item.studentId,item.date)&&allowed.has(item.studentId)&&item.date>=recentMonthStart()&&item.date<=today()&&item.status!=='absent'&&!absentKeys.has(`${item.studentId}|${item.date}`));const counts=new Map(),submittedCounts=new Map(),recordCounts=new Map(),partialStudents=new Set();records.forEach(item=>{if(item.defaultUnsubmitted&&item.status==='unsubmitted')return;recordCounts.set(item.studentId,(recordCounts.get(item.studentId)||0)+1);const weight=dailyForgottenWeight(item);if(weight)counts.set(item.studentId,(counts.get(item.studentId)||0)+weight);if(item.status==='submitted'||item.resolvedAt)submittedCounts.set(item.studentId,(submittedCounts.get(item.studentId)||0)+1);if(weight===.5)partialStudents.add(item.studentId);});const limit=normalizeHomeworkMedalLimit(await ClassDB.getMeta('homeworkMedalLimit',0)),medals=new Set(roster.filter(row=>homeworkMedalEligible(row.student.id,counts,partialStudents,recordCounts,limit)).map(row=>row.student.id));return{limit,counts,submittedCounts,recordCounts,partialStudents,hasRecords:records.length>0,medals};}
  function visibleRewardMedals(medalData){return state.pupilOverviewVisibility.reward?medalData.medals:new Set();}

  async function pupilAlerts(classItem){
    const records=(await ClassDB.getAllByIndex('records','classId',classItem.id)).filter(normalRecord),roster=(await rosterForClass(classItem.id,true)).filter(row=>!submissionExempt(row)),visibleRoster=roster.filter(row=>!pupilStatusHidden(row)),alerts=new Map(roster.map(row=>[row.student.id,[]])),visibleDailyIds=new Set(visibleRoster.map(row=>row.student.id));
    const absentKeys=new Set(records.filter(item=>item.type==='attendanceDaily'&&item.status==='absent').map(item=>`${item.studentId}|${item.date}`));
    const excluded=await classDailyExclusions(classItem.id,records),accommodation=dailyAccommodationData(records,excluded);
    if(state.pupilOverviewVisibility.daily)records.filter(item=>item.type==='dailyHomework'&&!excluded.has(item.date)&&!isDailyAccommodated(accommodation,item.studentId,item.date)&&visibleDailyIds.has(item.studentId)&&withinCurrentWeek(item.date)&&item.date<=today()&&item.status==='forgotten'&&!item.resolvedAt&&!absentKeys.has(`${item.studentId}|${item.date}`)).forEach(item=>alerts.get(item.studentId)?.push({kind:'daily',text:pupilText(`${relativeHomeworkLabel(item.date)}の宿題が出ていません`,`${pupilHomeworkDateLabel(item.date)}の しゅくだいを だしてね`)}));
    const week=currentWeekStart(),weekly=records.filter(item=>item.type==='weeklyOccurrence'&&mondayOf(item.dueDate)===week&&item.dueDate<=today()),weeklySubmissions=records.filter(item=>item.type==='weeklySubmission');
    if(state.pupilOverviewVisibility.weekly)for(const occurrence of weekly)for(const row of visibleRoster)if(!weeklySubmissions.some(item=>item.occurrenceId===occurrence.id&&item.studentId===row.student.id&&item.status==='submitted'))alerts.get(row.student.id).push({kind:'weekly',text:pupilText(`今週の${occurrence.title}が出ていません`,`${occurrence.title}を だしてね`)});
    const items=records.filter(item=>item.type==='occasionalItem'&&!item.archived&&item.dueDate<=today()),submissions=records.filter(item=>item.type==='occasionalSubmission');
    if(state.pupilOverviewVisibility.occasional)for(const item of items)for(const row of visibleRoster)if(!submissions.some(record=>record.itemId===item.id&&record.studentId===row.student.id&&record.status==='submitted'))alerts.get(row.student.id).push({kind:'occasional',text:pupilText(`${item.title}の提出物が出ていません`,`${item.title}を だしてね`)});
    return{roster,alerts,medalData:await homeworkMedalData(classItem.id)};
  }

  async function renderPupilAll(){
    const classItem=selectedClass();const {roster,alerts,medalData}=await pupilAlerts(classItem);const needing=roster.filter(row=>alerts.get(row.student.id).length),showAll=Boolean(state.pupilOverviewShowAll),visible=showAll?roster:needing;
    const countMode=state.pupilMonthlyCountMode==='submitted'?'submitted':'forgotten',countModeHtml=state.pupilOverviewVisibility.monthly?`<div class="pupil-monthly-count-switch" role="group" aria-label="${esc(pupilText('1か月の表示','1かげつの ひょうじ'))}"><button type="button" data-monthly-count-mode="forgotten" aria-pressed="${countMode==='forgotten'}">${esc(pupilText('忘れ回数','わすれた かいすう'))}</button><button type="button" data-monthly-count-mode="submitted" aria-pressed="${countMode==='submitted'}">${esc(pupilText('提出回数','だした かいすう'))}</button></div>`:'';
    document.getElementById('pupil-content').innerHTML=`<section class="pupil-overview-head"><div class="toolbar-line"><div><h1>${esc(pupilText('提出状況を確認','だすもの'))}</h1><p>${esc(pupilText('出していないものを確認します。','だしていない ものを たしかめます。'))}</p></div><div class="pupil-overview-actions">${countModeHtml}<button type="button" class="button" id="pupil-overview-toggle">${esc(pupilText(showAll?'アラートだけ表示':'全員表示',showAll?'しらせだけ':'みんなをみる'))}</button></div></div></section>${visible.length?`<section class="pupil-alert-grid">${visible.map(row=>{const items=alerts.get(row.student.id),hidden=pupilStatusHidden(row),forgottenCount=medalData.counts.get(row.student.id)||0,submittedCount=medalData.submittedCounts.get(row.student.id)||0,count=countMode==='submitted'?submittedCount:forgottenCount,countText=countMode==='submitted'?pupilText(`この1か月で ${count}回提出`,`この 1かげつで ${count}かい だした`):pupilText(`この1か月で ${count}回忘れ`,`この 1かげつで ${count}かい わすれた`),number=row.enrollment?.number?`${row.enrollment.number}. `:'';return`<article class="pupil-alert-card ${hidden?'all-clear':items.length?'needs-action':'all-clear'}"><div class="pupil-alert-name"><strong>${esc(number)}${esc(row.student.name)}</strong>${!hidden&&state.pupilOverviewVisibility.reward&&medalData.medals.has(row.student.id)?rewardIconHtml():''}</div>${hidden?'':`${state.pupilOverviewVisibility.monthly?`<div class="monthly-forgotten ${countMode}">${esc(countText)}</div>`:''}${items.length?`<div class="pupil-alert-list">${items.map(item=>`<button type="button" data-alert-tool="${item.kind}">! ${esc(item.text)}</button>`).join('')}</div>`:`<div class="all-clear-label">✓ ${esc(pupilText('表示中の項目に未提出はありません','だしていないものは ありません'))}</div>`}`}</article>`;}).join('')}</section>`:`<section class="panel empty-state"><strong>${esc(pupilText('いま確認が必要な児童はいません','いま しらせは ありません'))}</strong><p>${esc(pupilText('「全員表示」を押すと、全員の状況を確認できます。','「みんなをみる」をおすと、みんなを みられます。'))}</p></section>`}${!roster.length?`<section class="panel"><h2>${esc(pupilText('名簿が未登録です','なまえが とうろく されていません'))}</h2><p>${esc(pupilText('先生に知らせてください。','せんせいに しらせてね。'))}</p></section>`:''}<p class="pupil-overview-summary">${esc(pupilText(`表示中の項目で確認が必要な児童：${needing.length}人`,`たしかめる ひと：${needing.length}にん`))}</p>`;
    document.getElementById('pupil-overview-toggle').addEventListener('click',()=>{state.pupilOverviewShowAll=!showAll;renderPupilAll();});document.querySelectorAll('[data-monthly-count-mode]').forEach(button=>button.addEventListener('click',async()=>{const mode=button.dataset.monthlyCountMode;if(mode===state.pupilMonthlyCountMode)return;state.pupilMonthlyCountMode=mode;await ClassDB.setMeta('pupilMonthlyCountMode',mode);renderPupilAll();}));document.querySelectorAll('[data-alert-tool]').forEach(button=>button.addEventListener('click',()=>renderPupil(button.dataset.alertTool)));
  }

  function pupilDateNav(value,previousId,nextId,title=''){return `<div class="pupil-date-row"><button type="button" id="${previousId}" aria-label="前へ">◀</button><div><strong>${esc(shortJpDate(value))}</strong>${title?`<span>${esc(title)}</span>`:''}</div><button type="button" id="${nextId}" aria-label="次へ">▶</button></div>`;}

  async function renderPupilAttendance(){
    const classItem=selectedClass(),date=today();
    const roster=await rosterForClass(classItem?.id,true,date),records=await dailyRecords(classItem?.id,date),recordMap=new Map(records.map(record=>[record.studentId,record])),attendanceRows=await attendanceRecords(classItem?.id,date),storedAttendance=new Map(attendanceRows.map(record=>[record.studentId,record]));
    const attendanceMap=new Map(roster.map(row=>[row.student.id,{status:isStudentAbsent(storedAttendance,row.student.id,recordMap.get(row.student.id))?'absent':'attending'}]));
    const active=roster.filter(row=>!submissionExempt(row)),absent=active.filter(row=>attendanceMap.get(row.student.id)?.status==='absent').length;
    document.getElementById('pupil-content').innerHTML=`<section class="pupil-attendance-head"><div class="pupil-current-date">${esc(pupilDateText(date))}<span>${esc(pupilText('今日の出欠','きょうの しゅっけつ'))}</span></div><p>${esc(pupilText('欠席している人の名前を押してください。もう一度押すと出席に戻ります。','おやすみの ひとの なまえを おしてね。もういちど おすと もどります。'))}</p><div class="summary-row status-summary"><span class="summary-attending">${esc(pupilText('出席','いる'))} <strong>${active.length-absent}</strong></span><span class="summary-absent">${esc(pupilText('欠席','おやすみ'))} <strong>${absent}</strong></span></div></section>${roster.length?pupilStudentGrid(classItem,roster,attendanceMap,'attendance'):`<section class="panel"><h2>${esc(pupilText('名簿が未登録です','なまえが とうろく されていません'))}</h2></section>`}`;
    document.querySelectorAll('[data-student-id]').forEach(button=>button.addEventListener('click',()=>togglePupilAttendance(button.dataset.studentId,date)));
  }

  async function togglePupilAttendance(studentId,date){
    const classItem=selectedClass(),current=await ClassDB.get('records',attendanceDailyId(classItem.id,date,studentId));
    if(current){await moveToTrash(current);markFeedback(studentId,'attending');showToast('出席に戻しました');}
    else{await setAttendanceStatus(studentId,date,'absent');markFeedback(studentId,'absent');showToast('欠席にしました');}
    renderPupil('attendance');
  }

  async function renderPupilDaily(){
    const classItem=selectedClass();const date=today();state.pupilDate=date;
    const roster=await rosterForClass(classItem?.id,true,date);let classRecords=(await ClassDB.getAllByIndex('records','classId',classItem.id)).filter(normalRecord);classRecords=await ensureTodayDailyHomeworkDefaults(classItem.id,date,roster,classRecords);const records=classRecords.filter(item=>item.type==='dailyHomework'&&item.date===date),attendance=classRecords.filter(item=>item.type==='attendanceDaily'&&item.date===date),attendanceMap=new Map(attendance.map(record=>[record.studentId,record])),recordMap=new Map(records.map(record=>[record.studentId,record])),excluded=await classDailyExclusions(classItem.id,classRecords),accommodation=dailyAccommodationData(classRecords,excluded,date,[date]),map=new Map(roster.map(row=>{const record=recordMap.get(row.student.id);return[row.student.id,isStudentAbsent(attendanceMap,row.student.id,record)?{...(record||{}),status:'absent'}:isDailyAccommodated(accommodation,row.student.id,date)?{...(record||{}),status:'accommodated'}:record];})),medalData=await homeworkMedalData(classItem.id,roster,classRecords);
    const absentKeys=new Set(classRecords.filter(item=>item.type==='attendanceDaily'&&item.status==='absent').map(item=>`${item.studentId}|${item.date}`));const priorForgotten=new Set(classRecords.filter(item=>item.type==='dailyHomework'&&!excluded.has(item.date)&&!isDailyAccommodated(accommodation,item.studentId,item.date)&&item.date>=currentWeekStart(date)&&item.date<date&&['forgotten','partialForgotten'].includes(item.status)&&!item.resolvedAt&&!absentKeys.has(`${item.studentId}|${item.date}`)).map(item=>item.studentId));
    const totals={submitted:0,forgotten:0,partialForgotten:0,absent:0,accommodated:0,unsubmitted:0};roster.filter(row=>!pupilStatusHidden(row)&&(map.get(row.student.id)?.status!=='unsubmitted'||map.get(row.student.id)?.defaultUnsubmitted)).forEach(row=>{const status=map.get(row.student.id)?.status||'forgotten';totals[status]=(totals[status]||0)+1;});
    document.getElementById('pupil-content').innerHTML=`<div class="pupil-current-date">${esc(pupilDateText(date))}</div><div class="summary-row status-summary"><span class="summary-submitted">${esc(pupilText('提出','だした'))} <strong>${totals.submitted}</strong></span><span class="summary-forgotten">${esc(pupilText('忘れた','わすれた'))} <strong>${totals.forgotten}</strong></span><span class="summary-partial">${esc(pupilText('一部忘れた','すこし わすれた'))} <strong>${totals.partialForgotten}</strong></span><span class="summary-absent">${esc(pupilText('欠席','おやすみ'))} <strong>${totals.absent}</strong></span><span class="summary-accommodated">${esc(pupilText('欠席後・対象外','おやすみの つぎ'))} <strong>${totals.accommodated}</strong></span>${totals.unsubmitted?`<span class="summary-unsubmitted">未提出 <strong>${totals.unsubmitted}</strong></span>`:""}</div><p class="pupil-tap-order">${esc(pupilText('初期状態の名前を押すと、提出になります。欠席後の最初の登校日は対象外になり、先生が必要なときだけ変更します。','さいしょの なまえを おすと、だしたに なります。おやすみの つぎは せんせいが かくにんします。'))}</p>${roster.length?pupilStudentGrid(classItem,roster,map,'daily',priorForgotten,visibleRewardMedals(medalData)):`<section class="panel"><h2>${esc(pupilText('名簿が未登録です','なまえが とうろく されていません'))}</h2><p class="muted">${esc(pupilText('先生用画面を開いて、名簿を登録してください。','せんせいに しらせてね。'))}</p></section>`}`;
    document.querySelectorAll('[data-student-id]').forEach(button=>button.addEventListener('click',()=>handleDailyTap(button.dataset.studentId,date,'pupil')));
  }

  async function renderPupilWeekly(){
    const classItem=selectedClass();const roster=await rosterForClass(classItem.id,true);const data=await weeklyData(classItem.id);const occurrences=data.occurrences;const missingRecurring=missingRecurringWeeks(data);const medalData=await homeworkMedalData(classItem.id,roster,data.allRecords);
    const current=currentWeeklyOccurrences(data);if(!current.length){document.getElementById('pupil-content').innerHTML=`${weeklyRenewalNotice(missingRecurring,'pupil')}<section class="panel"><h2>${esc(pupilText('今週の週宿題はありません','こんしゅうの しゅくだいは ありません'))}</h2><p class="muted">${esc(pupilText('先生が今週の宿題を用意すると、ここに表示されます。前の週の提出をしたいときは、先生に伝えてください。','せんせいが こんしゅうの しゅくだいを よういすると、ここに でます。まえの しゅうの ていしゅつを したいときは、せんせいに つたえてね。'))}</p></section>`;wireWeeklyRenewal(missingRecurring,'pupil',()=>renderPupil('weekly'));return;}
    const occurrence=current.find(item=>item.id===state.pupilWeeklyId)||current[0];state.pupilWeeklyId=occurrence.id;const records=data.submissions.filter(item=>item.occurrenceId===occurrence.id);const map=new Map(records.map(item=>[item.studentId,item])),choices=current.length>1?`<div class="pupil-weekly-choices" role="tablist" aria-label="${esc(pupilText('今週の宿題','こんしゅうの しゅくだい'))}">${current.map(item=>`<button type="button" class="button ${item.id===occurrence.id?'primary':''}" data-pupil-weekly-choice="${item.id}" aria-selected="${item.id===occurrence.id}">${esc(item.title)}<small>${esc(pupilDateText(item.dueDate))}</small></button>`).join('')}</div>`:'';
    const totals={submitted:0,forgotten:0,unsubmitted:0};roster.filter(row=>!submissionExempt(row)).forEach(row=>{const status=map.get(row.student.id)?.status||'unsubmitted';totals[status]=(totals[status]||0)+1;});
    document.getElementById('pupil-content').innerHTML=`${weeklyRenewalNotice(missingRecurring,'pupil')}${choices}<div class="pupil-current-date">${esc(pupilDateText(occurrence.dueDate))}<span>${esc(occurrence.title)}</span></div><div class="summary-row status-summary"><span class="summary-submitted">${esc(pupilText('提出','だした'))} <strong>${totals.submitted}</strong></span><span class="summary-forgotten">${esc(pupilText('忘れた','わすれた'))} <strong>${totals.forgotten}</strong></span><span class="summary-unsubmitted">${esc(pupilText('未提出','まだ'))} <strong>${totals.unsubmitted}</strong></span></div><p class="pupil-tap-order">${esc(pupilText('名前を押すたびに「提出 → 忘れた → 未提出」の順で変わります。','なまえを おすと「だした → わすれた → まだ」の じゅんで かわります。'))}</p>${pupilStudentGrid(classItem,roster,map,'weekly',new Set(),visibleRewardMedals(medalData))}`;
    wireWeeklyRenewal(missingRecurring,'pupil',()=>renderPupil('weekly'));
    document.querySelectorAll('[data-pupil-weekly-choice]').forEach(button=>button.addEventListener('click',()=>{state.pupilWeeklyId=button.dataset.pupilWeeklyChoice;renderPupil('weekly');}));
    document.querySelectorAll('[data-student-id]').forEach(button=>button.addEventListener('click',()=>handlePupilWeeklyTap(button.dataset.studentId,occurrence)));
  }

  async function handlePupilWeeklyTap(studentId,occurrence){
    if(rolloverDue()&&!state.rolloverContinue){requireTeacher(()=>confirmOldYearContinuation(()=>handlePupilWeeklyTap(studentId,occurrence)));return;}
    return applyWeeklyTap(studentId,occurrence,()=>renderPupil('weekly'));
  }

  async function renderPupilOccasional(){
    const classItem=selectedClass();const roster=await rosterForClass(classItem.id,true);const data=await occasionalData(classItem.id);const items=data.items.filter(item=>!item.archived);const medalData=await homeworkMedalData(classItem.id,roster,data.allRecords);
    if(!items.length){document.getElementById('pupil-content').innerHTML=`<section class="panel"><h2>${esc(pupilText('提出物はありません','ていしゅつぶつは ありません'))}</h2><p class="muted">${esc(pupilText('先生が登録すると、ここに表示されます。','せんせいが とうろくすると、ここに でます。'))}</p></section>`;return;}
    const item=items.find(row=>row.id===state.pupilOccasionalId)||items[0];state.pupilOccasionalId=item.id;const records=data.submissions.filter(row=>row.itemId===item.id);const map=new Map(records.map(record=>[record.studentId,record]));
    const choices=items.length>1?`<div class="pupil-item-choices" role="group" aria-label="提出物を選択">${items.map(row=>`<button type="button" data-pupil-occasional-choice="${esc(row.id)}" aria-pressed="${row.id===item.id}">${esc(row.title)}<small>${esc(pupilDateText(row.dueDate))}</small></button>`).join('')}</div>`:'',totals={submitted:0,unsubmitted:0};
    roster.filter(row=>!submissionExempt(row)).forEach(row=>{const status=map.get(row.student.id)?.status==='submitted'?'submitted':'unsubmitted';totals[status]+=1;});
    document.getElementById('pupil-content').innerHTML=`${choices}<div class="pupil-current-date">${esc(pupilDateText(item.dueDate))}<span>${esc(item.title)}</span></div><div class="summary-row status-summary"><span class="summary-submitted">${esc(pupilText('提出','だした'))} <strong>${totals.submitted}</strong></span><span class="summary-unsubmitted">${esc(pupilText('未提出','まだ'))} <strong>${totals.unsubmitted}</strong></span></div><p class="pupil-tap-order">${esc(pupilText('名前を押して提出を記録します。','じぶんの なまえを おしてね。'))}</p>${pupilStudentGrid(classItem,roster,map,'occasional',new Set(),visibleRewardMedals(medalData))}`;
    document.querySelectorAll('[data-pupil-occasional-choice]').forEach(button=>button.addEventListener('click',()=>{state.pupilOccasionalId=button.dataset.pupilOccasionalChoice;renderPupil('occasional');}));
    document.querySelectorAll('[data-student-id]').forEach(button=>button.addEventListener('click',()=>handlePupilOccasionalTap(button.dataset.studentId,item)));
  }

  async function handlePupilOccasionalTap(studentId,item){
    if(rolloverDue()&&!state.rolloverContinue){requireTeacher(()=>confirmOldYearContinuation(()=>handlePupilOccasionalTap(studentId,item)));return;}
    const id=`occasional_${item.id}_${studentId}`;const current=await ClassDB.get('records',id);const next=current?.status==='submitted'?'unsubmitted':'submitted';
    await ClassDB.put('records',{...(current||{}),id,type:'occasionalSubmission',classId:selectedClass().id,studentId,date:today(),dueDate:item.dueDate,title:item.title,itemId:item.id,status:next});markFeedback(studentId,next);showToast(next==='submitted'?'提出済みにしました':'未提出に戻しました');renderPupil('occasional');
  }

  function pupilStatusHidden(row){return Boolean(row?.enrollment?.hidePupilHomeworkStatus);}
  function studentCard(row,record,kind='daily',priorForgotten=false,medals=new Set()){
    const defaults={daily:'forgotten',attendance:'attending',weekly:'unsubmitted',occasional:'unsubmitted'};const status=record?.status||defaults[kind],exchangeSeatOnly=submissionExempt(row),teacherOnly=kind==='daily'&&(status==='accommodated'||status==='unsubmitted'&&!record?.defaultUnsubmitted),hideDaily=kind==='daily'&&(pupilStatusHidden(row)||status==='unsubmitted'&&!record?.defaultUnsubmitted);
    const defaultForgotten=kind==='daily'&&record?.defaultForgotten&&status==='forgotten',statusLabel=defaultForgotten?pupilText('! 提出忘れ','! だしわすれ'):pupilStatusLabel(status);
    const number=row.enrollment?.number?`${row.enrollment.number}. `:'';
    return `<button type="button" class="student-card ${exchangeSeatOnly?'exchange-seat-only':hideDaily?'pupil-status-hidden':defaultForgotten?'default-forgotten':status}${!exchangeSeatOnly&&!hideDaily&&priorForgotten?' has-prior-forgotten':''}${!hideDaily?feedbackClass(row.student.id):''}" data-student-id="${row.student.id}" ${exchangeSeatOnly||teacherOnly?'disabled':''}><strong>${esc(number)}${esc(row.student.name)}${!exchangeSeatOnly&&!hideDaily&&medals.has(row.student.id)?rewardIconHtml('medal-inline'):''}</strong>${exchangeSeatOnly||hideDaily?'':`<span class="state ${defaultForgotten?'default-forgotten':status}">${esc(statusLabel)}</span>${priorForgotten?`<span class="prior-flag">${esc(pupilText('今週の要確認あり','こんしゅう たしかめてね'))}</span>`:''}`}</button>`;
  }
  function pupilStudentGrid(classItem,roster,records,kind,priorForgotten=new Set(),medals=new Set()){
    const byId=new Map(roster.map(row=>[row.student.id,row]));const shape=classItem?.activeSeatLayout;const useShape=Array.isArray(shape)&&shape.length>0;const body=useShape?shape.map(id=>id&&byId.has(id)?studentCard(byId.get(id),records.get(id),kind,priorForgotten.has(id),medals):'<div class="student-card grid-empty"><span>空席</span></div>').join(''):roster.map(row=>studentCard(row,records.get(row.student.id),kind,priorForgotten.has(row.student.id),medals)).join('');const style=useShape?` style="--active-seat-cols:${classItem.activeSeatCols||6}"`:'';const autoCompact=roster.length>=30||Number(classItem?.activeSeatCols)>=7,compact=state.rosterDensity==='compact'||(state.rosterDensity==='auto'&&autoCompact),roomy=state.rosterDensity==='standard';return`<section class="student-grid ${useShape?'seat-shaped ':''}${compact?'compact-roster':''}${roomy?'roomy-roster':''}"${style}>${body}</section>`;
  }
  function invalidateRosterCache(){state.rosterCache?.clear?.();}
  async function rosterForClass(classId,useSeatOrder=false,atDate=null){
    if(!classId)return[];
    const key=`${classId}|${useSeatOrder?'seat':'number'}|${atDate||'active'}|${state.rosterLoadedForClassId||'live'}`;
    const cached=state.rosterCache?.get(key);if(cached)return cached;
    const load=(async()=>{const classItem=state.classes.find(item=>item.id===classId);const order=useSeatOrder?(classItem?.dailyStudentOrder||[]):[];
      const enrollments=(await ClassDB.getAllByIndex('enrollments','classId',classId)).filter(item=>!item.deletedAt&&(atDate?(item.startDate||state.year.startDate)<=atDate&&(!item.endDate||item.endDate>=atDate):!item.endDate)).sort((a,b)=>{const ai=order.indexOf(a.studentId),bi=order.indexOf(b.studentId);if(ai>=0||bi>=0)return(ai<0?999:ai)-(bi<0?999:bi);return(a.number||999)-(b.number||999);});
      const studentIds=new Set(enrollments.map(item=>item.studentId)),students=(await ClassDB.getAll('students')).filter(item=>studentIds.has(item.id)),byId=new Map(students.map(item=>[item.id,item]));
      return enrollments.map(enrollment=>({enrollment,student:byId.get(enrollment.studentId)})).filter(row=>row.student);
    })();
    state.rosterCache?.set(key,load);try{return await load;}catch(error){state.rosterCache?.delete(key);throw error;}
  }
  async function captureSeatSnapshot(classId,atDate=null){
    const classItem=state.classes.find(item=>item.id===classId),roster=await rosterForClass(classId,true,atDate),layout=Array.isArray(classItem?.activeSeatLayout)&&classItem.activeSeatLayout.length?[...classItem.activeSeatLayout]:roster.map(row=>row.student.id);
    return{layout,studentIds:roster.map(row=>row.student.id),cols:Math.max(1,Number(classItem?.activeSeatCols)||6),aisles:[...(classItem?.activeSeatAisleAfterColumns||[])],capturedAt:ClassDB.now()};
  }
  async function enrollmentPeriodsForStudent(classId,studentId){return(await ClassDB.getAllByIndex('enrollments','studentId',studentId)).filter(item=>item.classId===classId&&!item.deletedAt).sort((a,b)=>String(b.startDate||'').localeCompare(String(a.startDate||'')));}
  function dateInEnrollment(date,enrollment){return Boolean(date&&enrollment&&(enrollment.startDate||state.year.startDate)<=date&&(!enrollment.endDate||date<=enrollment.endDate));}
  async function rosterForRange(classId,start,end){const enrollments=(await ClassDB.getAllByIndex('enrollments','classId',classId)).filter(item=>!item.deletedAt&&(item.startDate||state.year.startDate)<=end&&(!item.endDate||item.endDate>=start)),studentIds=new Set(enrollments.map(item=>item.studentId)),students=(await ClassDB.getAll('students')).filter(item=>studentIds.has(item.id)),periods=new Map();for(const enrollment of enrollments){if(!periods.has(enrollment.studentId))periods.set(enrollment.studentId,[]);periods.get(enrollment.studentId).push(enrollment);}return students.map(student=>{const list=periods.get(student.id).sort((a,b)=>String(b.startDate||'').localeCompare(String(a.startDate||'')));return{student,enrollment:list[0],enrollments:list};}).sort((a,b)=>(a.enrollment.number||999)-(b.enrollment.number||999));}
  async function dailyRecords(classId,date){const records=await ClassDB.getAllByIndex('records','classId',classId);return records.filter(item=>item.type==='dailyHomework'&&item.date===date&&normalRecord(item));}
  async function attendanceRecords(classId,date){const records=await ClassDB.getAllByIndex('records','classId',classId);return records.filter(item=>item.type==='attendanceDaily'&&item.date===date&&normalRecord(item));}
  function isStudentAbsent(attendanceMap,studentId,dailyRecord=null){return attendanceMap.get(studentId)?.status==='absent'||dailyRecord?.status==='absent';}
  async function setAttendanceStatus(studentId,date,status='absent'){const classItem=selectedClass(),id=attendanceDailyId(classItem.id,date,studentId),current=await ClassDB.get('records',id);if(status!=='absent'){if(current)await moveToTrash(current);return null;}const saved=await ClassDB.put('records',{...(current||{}),id,type:'attendanceDaily',classId:classItem.id,studentId,date,status:'absent'});await ClassDB.remove('trash',`trash_${id}`);return saved;}
  const dailyTapQueues=new Map();
  function previousUnresolvedDaily(records,classId,date,excluded=new Map()){
    const dates=records.filter(item=>item.type==='dailyHomework'&&!excluded.has(item.date)&&item.classId===classId&&item.date<date).map(item=>item.date).sort();
    const previousDate=dates.at(-1);
    return records.filter(item=>item.type==='dailyHomework'&&item.classId===classId&&item.date===previousDate&&['forgotten','partialForgotten'].includes(item.status)&&!item.resolvedAt);
  }
  async function handleDailyTap(studentId,date=state.pupilDate||today(),mode='pupil'){
    const classId=selectedClass()?.id||'',key=`${mode}:${classId}:${date}:${studentId}`;
    const previous=dailyTapQueues.get(key)||Promise.resolve();
    const current=previous.catch(()=>{}).then(()=>handleDailyTapUnlocked(studentId,date,mode));
    dailyTapQueues.set(key,current);
    try{return await current;}finally{if(dailyTapQueues.get(key)===current)dailyTapQueues.delete(key);}
  }
  async function handleDailyTapUnlocked(studentId,date=state.pupilDate||today(),mode='pupil'){
    if(mode==='pupil'&&rolloverDue()&&!state.rolloverContinue){requireTeacher(()=>confirmOldYearContinuation(()=>handleDailyTapUnlocked(studentId,date,mode)));return;}
    const classItem=selectedClass();
    const id=dailyHomeworkId(classItem.id,date,studentId);
    const current=await ClassDB.get('records',id);
    const all=(await ClassDB.getAllByIndex('records','studentId',studentId)).filter(normalRecord);
    const classRecords=await ClassDB.getAllByIndex('records','classId',classItem.id),excluded=await classDailyExclusions(classItem.id,classRecords),accommodation=dailyAccommodationData(classRecords,excluded,date,[date]),accommodated=isDailyAccommodated(accommodation,studentId,date);
    const prior=previousUnresolvedDaily(all,classItem.id,date,excluded).filter(item=>!isDailyAccommodated(accommodation,studentId,item.date)&&!all.some(r=>r.classId===classItem.id&&r.date===item.date&&r.type==='attendanceDaily'&&r.status==='absent'));

    const attendance=await ClassDB.get('records',attendanceDailyId(classItem.id,date,studentId));if(mode==='pupil'&&attendance?.status==='absent'){showToast('欠席になっています。出欠画面で先生に確認してください');return;}if(mode==='pupil'&&accommodated){showToast('欠席後のため対象外です。先生が確認します');return;}if(mode==='pupil'&&current?.status==='unsubmitted'&&!current.defaultUnsubmitted){showToast('この状態は先生が設定しています');return;}if(prior.length){openDailyWeekDialog(studentId,prior,date,mode);return;}const next=current?.defaultForgotten?'submitted':dailyNextStatus(current?.status,mode);
    if(next==='absent')await setAttendanceStatus(studentId,date,'absent');
    else await setDailyStatus(studentId,date,next,{absenceAccommodationOverride:accommodated?'include':current?.absenceAccommodationOverride});
    markFeedback(studentId,next);const message=next==='submitted'?'提出にしました':next==='forgotten'?'忘れたにしました':next==='partialForgotten'?'一部忘れたにしました':next==='absent'?'欠席にしました':'未提出にしました';await renderDailyContext(mode);
      if(mode==='teacher')showUndoToast(message,async()=>{if(current){await ClassDB.put('records',current);await ClassDB.remove('trash',`trash_${id}`);}else await moveToTrash(await ClassDB.get('records',id));await renderDailyContext(mode);});else showToast(message);
  }
  function dailyNextStatus(status,mode='pupil'){return mode==='teacher'?(status==='submitted'?'forgotten':['forgotten','partialForgotten'].includes(status)?'unsubmitted':'submitted'):(status==='submitted'?'forgotten':status==='forgotten'?'partialForgotten':'submitted');}
  function trashEntryFor(record){const deletedAt=ClassDB.now(),deviceId=ClassDB.deviceId();return{id:`trash_${record.id}`,record:{...record,deletedAt},deletedAt,purgeAfter:new Date(Date.now()+30*86400000).toISOString(),createdAt:deletedAt,updatedAt:deletedAt,deviceId};}
  async function moveToTrash(record){if(!record)return;await ClassDB.applyBatch({puts:{trash:[trashEntryFor(record)]},deletes:{records:[record.id]}});}
  async function openDailyWeekDialog(studentId,prior,date,mode){
    const classId=selectedClass().id,student=await ClassDB.get('students',studentId),current=await ClassDB.get('records',dailyHomeworkId(classId,date,studentId)),attendance=(await ClassDB.getAllByIndex('records','studentId',studentId)).filter(item=>item.type==='attendanceDaily'&&item.classId===classId&&normalRecord(item)),attendanceByDate=new Set(attendance.map(item=>item.date)),items=[...prior];if(!items.some(item=>item.date===date))items.push(current||{date,status:date===today()?'forgotten':'unconfirmed'});items.sort((a,b)=>a.date.localeCompare(b.date));
    openDialog(`<h2>${esc(student?.name||'児童')}の宿題を確認</h2><p class="muted">前回の宿題に要確認があるため、前回分と今日の分を表示しています。それぞれの状態を選んでください。</p><div class="daily-week-list">${items.map(item=>{const status=attendanceByDate.has(item.date)?'absent':item.resolvedAt?'submitted':item.status;return`<div class="daily-week-row" data-daily-row="${item.date}"><div><strong>${esc(relativeHomeworkLabel(item.date,date))}</strong><span>${esc(shortJpDate(item.date))}</span>${item.defaultForgotten&&status==='forgotten'?'<small>現在：提出忘れ</small>':''}</div><div class="daily-choice"><button type="button" data-daily-choice="submitted" data-daily-date="${item.date}" aria-pressed="${status==='submitted'}">✓ 提出</button><button type="button" data-daily-choice="forgotten" data-daily-date="${item.date}" aria-pressed="${status==='forgotten'&&!item.defaultForgotten}">! 忘れた</button><button type="button" data-daily-choice="partialForgotten" data-daily-date="${item.date}" aria-pressed="${status==='partialForgotten'}">△ 一部忘れた</button>${mode==='teacher'?`<button type="button" data-daily-choice="unsubmitted" data-daily-date="${item.date}" aria-pressed="${status==='unsubmitted'}">未提出</button>`:''}<button type="button" data-daily-choice="absent" data-daily-date="${item.date}" aria-pressed="${status==='absent'}">欠席</button></div></div>`;}).join('')}</div><div class="dialog-actions"><button type="button" class="button primary" id="daily-week-close">閉じて反映</button></div>`);
    document.querySelectorAll('[data-daily-choice]').forEach(button=>button.addEventListener('click',async()=>{const day=button.dataset.dailyDate,status=button.dataset.dailyChoice,existing=await ClassDB.get('records',dailyHomeworkId(classId,day,studentId));if(status==='absent')await setAttendanceStatus(studentId,day,'absent');else{if(status==='submitted'&&day<date&&['forgotten','partialForgotten'].includes(existing?.status))await resolvePrior(existing);else await setDailyStatus(studentId,day,status);}const row=button.closest('[data-daily-row]');row.querySelectorAll('[data-daily-choice]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));markFeedback(studentId,status);showToast(status==='submitted'?'提出にしました':status==='forgotten'?'忘れたにしました':status==='absent'?'欠席にしました':status==='unsubmitted'?'未提出にしました':'一部忘れたにしました');}));
    document.getElementById('daily-week-close').addEventListener('click',()=>{closeDialog();renderDailyContext(mode);});
  }
  async function resolvePrior(record){await ClassDB.put('records',{...record,status:'submitted',defaultForgotten:false,resolvedAt:ClassDB.now()});}
  async function openDailyAbsenceDialog(date){
    const classItem=selectedClass(),roster=await rosterForClass(classItem.id,true,date),attendance=await attendanceRecords(classItem.id,date),absentIds=new Set(attendance.map(item=>item.studentId)),byId=new Map(roster.map(row=>[row.student.id,row])),layout=Array.isArray(classItem.activeSeatLayout)&&classItem.activeSeatLayout.length?classItem.activeSeatLayout:roster.map(row=>row.student.id),seatItem=row=>submissionExempt(row)?`<span class="daily-absence-seat exchange-seat-only"><span><small>${esc(row.enrollment?.number||'')}</small>${esc(row.student.name)}<em>座席のみ</em></span></span>`:`<label class="daily-absence-seat"><input type="checkbox" data-daily-absent="${row.student.id}" ${absentIds.has(row.student.id)?'checked':''}><span><small>${esc(row.enrollment?.number||'')}</small>${esc(row.student.name)}</span></label>`,seatGrid=layout.filter(id=>id&&byId.has(id)).map(id=>seatItem(byId.get(id))).join('');
    openDialog(`<h2>${esc(shortJpDate(date))}の欠席を設定</h2><p class="muted">座席順で選びます。画面の幅に合わせて並び替わるため、横にスクロールせずに選べます。欠席にした児童は、この日の宿題忘れ・月間の忘れ回数・児童用の忘れ物表示に含めません。</p><form id="daily-absence-form"><div class="daily-absence-grid">${seatGrid}</div><div class="dialog-actions"><button type="button" class="button" id="daily-absence-cancel">キャンセル</button><button type="submit" class="button primary" id="daily-absence-save">保存する</button></div></form>`);
    document.getElementById('daily-absence-cancel').addEventListener('click',requestDialogClose);document.getElementById('daily-absence-form').addEventListener('submit',event=>{event.preventDefault();const button=document.getElementById('daily-absence-save');runOnce(button,async()=>{const selected=new Set([...document.querySelectorAll('[data-daily-absent]:checked')].map(input=>input.dataset.dailyAbsent));for(const row of roster){const isAbsent=absentIds.has(row.student.id);if(selected.has(row.student.id)&&!isAbsent)await setAttendanceStatus(row.student.id,date,'absent');if(!selected.has(row.student.id)&&isAbsent)await setAttendanceStatus(row.student.id,date,'attending');}closeDialog();showToast(selected.size?`${selected.size}人を欠席にしました`:'欠席設定を解除しました');renderTeacherDaily();});});
  }
  function dailyHistory(current,status){if(status==='forgotten')return{forgottenAt:current?.forgottenAt||ClassDB.now(),partialForgottenAt:current?.partialForgottenAt||null,hadPartialForgotten:Boolean(current?.hadPartialForgotten)};if(status==='partialForgotten')return{forgottenAt:null,partialForgottenAt:current?.partialForgottenAt||ClassDB.now(),hadPartialForgotten:true};return{forgottenAt:current?.forgottenAt||null,partialForgottenAt:current?.partialForgottenAt||null,hadPartialForgotten:Boolean(current?.hadPartialForgotten)};}
  async function setDailyStatus(studentId,date,status,options={}){if(status==='absent')return setAttendanceStatus(studentId,date,'absent');const classItem=selectedClass();const id=dailyHomeworkId(classItem.id,date,studentId);const current=await ClassDB.get('records',id),override=options.absenceAccommodationOverride??current?.absenceAccommodationOverride??null;await ClassDB.put('records',{...(current||{}),id,type:'dailyHomework',classId:classItem.id,studentId,date,status,defaultUnsubmitted:false,defaultForgotten:false,attendancePrevious:null,resolvedAt:null,absenceAccommodationOverride:override,...dailyHistory(current,status)});}

  function legacyDailyStatusAfterAttendance(previous){
    const status=previous?.status;
    return ['submitted','forgotten','partialForgotten','unconfirmed'].includes(status)?status:'unconfirmed';
  }
  async function migrateAttendanceRecordsV155(){
    if(await ClassDB.getMeta('attendanceSeparatedV155',false))return{migrated:0};
    const records=await ClassDB.getAll('records'),daily=records.filter(item=>item.type==='dailyHomework'&&item.status==='absent'&&normalRecord(item)),puts=[];
    for(const item of daily){
      const previous=item.attendancePrevious||{},attendanceId=attendanceDailyId(item.classId,item.date,item.studentId),existing=records.find(row=>row.id===attendanceId);
      if(!existing)puts.push({id:attendanceId,type:'attendanceDaily',classId:item.classId,studentId:item.studentId,date:item.date,status:'absent',migratedFromDailyId:item.id,createdAt:item.createdAt,updatedAt:ClassDB.now(),deviceId:ClassDB.deviceId()});
      puts.push({...item,...previous,status:legacyDailyStatusAfterAttendance(previous),attendancePrevious:null,legacyAttendanceSnapshot:{status:'absent',previous:item.attendancePrevious||null},updatedAt:ClassDB.now(),deviceId:ClassDB.deviceId()});
    }
    if(puts.length)await ClassDB.applyBatch({puts:{records:puts}});
    await ClassDB.setMeta('attendanceSeparatedV155',{at:ClassDB.now(),migrated:daily.length});
    return{migrated:daily.length};
  }
  async function renderSettings(){
    if(!teacherActive()){renderPupil();return;}
    state.route='teacher-settings';state.activeTool='settings';
    const classItem=selectedClass();applyClassTheme(classItem);
    app.innerHTML=`<div class="app-shell">${headerHtml('設定')}<main class="page settings-page" data-page-key="settings"><div id="settings-content" class="settings-content" data-settings-content></div></main>${teacherFooter('settings')}</div>`;
    wireCommonHeader('settings');document.querySelector('[data-breadcrumb-home]')?.addEventListener('click',()=>navigateSafely(renderHome));document.querySelectorAll('[data-footer-tool]').forEach(button=>button.addEventListener('click',()=>navigateSafely(()=>openFooterItem(button.dataset.footerTool))));
    renderSettingsContent();
  }
