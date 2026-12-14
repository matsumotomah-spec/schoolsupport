"use strict";

  const app=document.getElementById('app');
  const dialog=document.getElementById('dialog');
  const toastElement=document.getElementById('toast');
  const AUTH_MS=5*60*1000;
  const AUTH_ITERATIONS=210000;
  const PIN_LENGTH=6;
  const PIN_MAX_FAILURES=5;
  const PIN_LOCK_MS=30*1000;
  const APP_VERSION='204';
  const APP_UPDATED_AT='2026-11-04';
  const PIN_ATTEMPT_KEY='classSupportPinAttemptsV1';
  const CLEANING_DRAFT_KEY_PREFIX='classSupportCleaningDraftV1:';
  const CLEANING_DRAFT_MAX_BYTES=202000;
  const CLEANING_DRAFT_TTL_MS=7*24*60*60*1000;
  const MANUAL_QUIZ_DRAFT_KEY_PREFIX='classSupportManualQuizDraftV1:';
  const MANUAL_QUIZ_DRAFT_MAX_BYTES=100000;
  const MANUAL_QUIZ_DRAFT_TTL_MS=7*24*60*60*1000;
  const WEEKLY_CREATOR_DRAFT_KEY_PREFIX='classSupportWeeklyCreatorDraftV1:';
  const WEEKLY_CREATOR_DRAFT_MAX_BYTES=20200;
  const WEEKLY_CREATOR_DRAFT_TTL_MS=7*24*60*60*1000;
  const USAGE_STATS_KEY='usageStatsV1';
  const USAGE_ENABLED_KEY='usageStatsEnabled';
  const USAGE_RETENTION_DAYS=90;
  const COLORS=['#d85b5b','#ef9fb4','#4e78b8','#9adfe8','#efd66e','#397257','#7651a8'];
  const SUBJECTS=['国語','算数','理科','社会','生活','音楽','図画工作','家庭','体育','外国語','道徳','総合','自立活動'];
  const SUPPORT_TAGS={
    '理解・技能':['理解できた','手順を覚えた','自力でできた'],
    '取組・集中':['集中して取り組んだ','最後まで続けた','切り替えられた'],
    '発言・表現':['自分の考えを伝えた','理由を説明した','質問できた'],
    '他者との関わり':['友達と協力した','相手の話を聞いた','助けを求められた'],
    '作品（文・絵）':['丁寧に仕上げた','工夫が見られた','自分らしく表現した']
  };
  const MEMO_TAGS=['集中していた','意欲的だった','自力でできた','工夫していた','最後まで取り組んだ','発表した','考えを伝えた','友達と協力した'];
  const DEFAULT_CERTIFICATE_TAGS=Object.freeze(['準備や身の回りを整えた','元気に取り組んだ','自分から考えて行動した','最後までやり切った','工夫して取り組んだ','友達と協力した','みんなのために働いた','誰にでも公平に接した','ルールやみんなの物を大切にした','成長が見られた']);
  const CERTIFICATE_BEHAVIOR_CATEGORY_MAP=Object.freeze({'準備や身の回りを整えた':'life_habits','元気に取り組んだ':'health','自分から考えて行動した':'autonomy','最後までやり切った':'responsibility','工夫して取り組んだ':'creativity','友達と協力した':'kindness','みんなのために働いた':'service','誰にでも公平に接した':'fairness','ルールやみんなの物を大切にした':'public_mind','成長が見られた':'growth'});
  const CERTIFICATE_CATEGORY_OPTIONS=Object.freeze([{id:'life_habits',label:'基本的な生活習慣'},{id:'health',label:'健康・体力の向上'},{id:'autonomy',label:'自主・自律'},{id:'responsibility',label:'責任感'},{id:'creativity',label:'創意工夫'},{id:'kindness',label:'思いやり・協力'},{id:'service',label:'勤労奉仕'},{id:'fairness',label:'公正・公平'},{id:'public_mind',label:'公共心・公徳心'},{id:'growth',label:'成長・挑戦'}]);
  const LEGACY_CERTIFICATE_TAGS=Object.freeze(['最後まで取り組んだ','工夫した','友達を助けた','よく発表した','丁寧に仕上げた']);
  async function certificateTagDefinitionsForInput(){const stored=await ClassDB.getMeta('certificateTagDefinitions',[]),definitions=Array.isArray(stored)?stored:[],custom=definitions.filter(item=>item&&item.label&&!LEGACY_CERTIFICATE_TAGS.includes(item.label)).map(item=>({label:String(item.label).trim(),categoryId:item.categoryId||null}));return[...new Map([...DEFAULT_CERTIFICATE_TAGS.map(label=>({label,categoryId:CERTIFICATE_BEHAVIOR_CATEGORY_MAP[label]||null})),...custom].map(item=>[item.label,item])).values()];}
  async function certificateTagsForInput(){return(await certificateTagDefinitionsForInput()).map(item=>item.label);}
  const STANDARD_ICONS={daily:'✏️',weekly:'📅',certificate:'🏅',records:'📝',memo:'💡',behavior:'🌱',assessment:'📊',tests:'🔢',grades:'📈',occasional:'📨',cleaning:'🧹',seating:'🪑',reports:'💬',support:'🧭',settings:'⚙️'};
  const DEFAULT_EMOJI_ICONS={...STANDARD_ICONS};
  const FOOTER_ITEMS=[['daily','毎日の宿題'],['weekly','週宿題'],['assessment','ノート評価'],['records','児童の記録'],['tests','小テスト'],['occasional','提出物'],['certificate','ミニ賞状'],['grades','成績管理'],['settings','設定']];
  const DEFAULT_FOOTER_LAYOUT=FOOTER_ITEMS.filter(([id])=>id!=='settings').map(([id])=>id);
  function normalizeFooterLayout(value){const valid=[...new Set((Array.isArray(value)?value:[]).filter(id=>FOOTER_ITEMS.some(([known])=>known===id)))];return valid.length>=3?valid:DEFAULT_FOOTER_LAYOUT;}
  function footerLabel(id){return FOOTER_ITEMS.find(([known])=>known===id)?.[1]||id;}
  function scoreListToolbarHtml(orderKey){return`<div class="score-list-toolbar"><strong>並び方</strong><div class="order-toggle"><button type="button" data-score-order="${esc(orderKey)}" data-score-value="seat">座席順</button><button type="button" data-score-order="${esc(orderKey)}" data-score-value="number">出席番号順</button></div></div>`;}
  function scoreListGridHtml(className,rows,renderCard,emptyText='名簿がありません。'){const cards=rows.map(renderCard).join('');return`<div class="${esc(className)}">${cards||`<p class="muted">${esc(emptyText)}</p>`}</div>`;}
  function scoreListOrderState(orderKey,order){document.querySelectorAll(`[data-score-order="${CSS.escape(orderKey)}"]`).forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.scoreValue===order)));}
  const state={
    year:null,
    classes:[],
    selectedClassId:null,
    theme:'light',
    teacherUntil:0,
    sessionSecret:null,
    pinFailures:0,
    pinLockedUntil:0,
    route:'boot',
    settingsTab:'guide',
    classSettingsView:'list',
    rosterDraft:[],
    rosterLoadedForClassId:null,
    rosterCache:new Map(),
    cleaningHistoryCache:new Map(),
    activeTool:null,
    toolDraft:{},
    pupilTool:'all',
    pupilDate:null,
    pupilWeeklyId:null,
    pupilOccasionalId:null,
    migrationSources:[],
    migrationPromptShown:false,
    verifiedLegacyCleanupKeys:[],
    setupDraft:null,
    rolloverArchiveVerified:null,
    rolloverDraft:null,
    rolloverContinue:false,
    lockTimer:null,
    dataInSettings:false,
    weeklyPromptShown:new Set(),
    feedback:null,
    usageStatsEnabled:true,
    iconMode:'standard',
    emojiIcons:{...DEFAULT_EMOJI_ICONS},
    rewardIcon:'🏅',
    testGradeThresholds:null,
    showMonthlyForgotten:true,
    pupilMonthlyCountMode:'forgotten',
    pupilOverviewVisibility:{daily:true,weekly:true,occasional:true,monthly:true,reward:true},
    pupilKanaMode:false,
    showExplanations:true,
    informationMode:'standard',
    rosterDensity:'auto',
    focusMode:false,
    pcPinlessMode:false,
    lastSyncAt:null,
    studentReturnTool:null,
    onboardingStep:0,
    footerLayout:[...DEFAULT_FOOTER_LAYOUT],
    trashDisplayLimit:50,
    drafts:{roster:false,forms:new Set(),nextFormId:0}
  };
  function rosterDraftIsDirty(){return Boolean(state.drafts?.roster);}
  function markRosterDraftDirty(dirty=true){state.drafts.roster=Boolean(dirty);}
  function formDraftKey(form){if(!form?.dataset)return'';if(!form.dataset.draftKey)form.dataset.draftKey=form.id||`form-${++state.drafts.nextFormId}`;return form.dataset.draftKey;}
  function markFormDraftDirty(form){const key=formDraftKey(form);if(key)state.drafts.forms.add(key);}
  function clearFormDraft(form){const key=formDraftKey(form);if(key)state.drafts.forms.delete(key);}
  function completeFormDraft(form){
    // Event.currentTarget becomes null after an await.  Fall back to the
    // dirty form that is still mounted so successful async saves clear only
    // their own draft marker.
    const target=form||document.activeElement?.closest?.('form')||[...document.querySelectorAll('form')].find(candidate=>state.drafts.forms.has(formDraftKey(candidate)));
    if(target)clearFormDraft(target);
  }
  function hasUnsavedDraft(){return rosterDraftIsDirty()||state.drafts.forms.size>0;}
  function clearUnsavedDrafts(){markRosterDraftDirty(false);state.drafts.forms.clear();}
  function cleaningDraftStorageKey(yearId=state.year?.id,classId=state.selectedClassId){return yearId&&classId?`${CLEANING_DRAFT_KEY_PREFIX}${yearId}:${classId}`:'';}
  function clearRecoverableCleaningDraft(yearId=state.year?.id,classId=state.selectedClassId){const key=cleaningDraftStorageKey(yearId,classId);if(!key)return;try{localStorage.removeItem(key);}catch{}}
  function persistRecoverableCleaningDraft(draft){
    const key=cleaningDraftStorageKey(),dailyId=draft?.id,date=draft?.date;
    if(!key||!dailyId||!date)return false;
    try{
      const savedAt=Date.now(),payload=JSON.stringify({version:1,yearId:state.year.id,classId:state.selectedClassId,dailyId,date,savedAt,expiresAt:savedAt+CLEANING_DRAFT_TTL_MS,draft});
      if(new TextEncoder().encode(payload).byteLength>CLEANING_DRAFT_MAX_BYTES)return false;
      localStorage.setItem(key,payload);return true;
    }catch{return false;}
  }
  function restoreRecoverableCleaningDraft(){
    const key=cleaningDraftStorageKey();if(!key)return null;
    try{
      const raw=localStorage.getItem(key);if(!raw)return null;
      if(new TextEncoder().encode(raw).byteLength>CLEANING_DRAFT_MAX_BYTES){localStorage.removeItem(key);return null;}
      const saved=JSON.parse(raw),valid=saved?.version===1&&saved.yearId===state.year?.id&&saved.classId===state.selectedClassId&&saved.dailyId&&saved.date&&saved.draft?.id===saved.dailyId&&saved.draft?.date===saved.date&&Array.isArray(saved.draft?.groups)&&Number(saved.expiresAt)>Date.now();
      if(!valid){localStorage.removeItem(key);return null;}
      state.toolDraft.cleaningTeacherEdit=saved.draft;state.toolDraft.cleaningTeacherEditDirty=true;state.drafts.forms.add('cleaning-edit-form');return saved.draft;
    }catch{try{localStorage.removeItem(key);}catch{}return null;}
  }
  function discardRecoverableCleaningDraft(){if(!state.toolDraft?.cleaningTeacherEdit)return;clearRecoverableCleaningDraft();state.drafts.forms.delete('cleaning-edit-form');state.toolDraft.cleaningTeacherEdit=null;state.toolDraft.cleaningTeacherEditDirty=false;}
  function manualQuizDraftStorageKey(yearId=state.year?.id,classId=state.selectedClassId){return yearId&&classId?`${MANUAL_QUIZ_DRAFT_KEY_PREFIX}${yearId}:${classId}`:'';}
  function clearRecoverableManualQuizDraft(yearId=state.year?.id,classId=state.selectedClassId){const key=manualQuizDraftStorageKey(yearId,classId);if(!key)return;try{localStorage.removeItem(key);}catch{}}
  function normalizeManualQuizDraft(draft){
    const scores=Object.fromEntries(Object.entries(draft?.scores||{}).filter(([studentId,point])=>studentId&&Number.isFinite(point)&&point>=0&&point<=100).map(([studentId,point])=>[studentId,Math.round(point)]));
    return{kind:draft?.kind==='calculation'?'calculation':'kanji',date:typeof draft?.date==='string'?draft.date:'',title:typeof draft?.title==='string'?draft.title.slice(0,202):'',orderMode:draft?.orderMode==='number'?'number':'seat',inputMode:draft?.inputMode==='direct'?'direct':'buttons',sourceTestId:typeof draft?.sourceTestId==='string'?draft.sourceTestId:'',scores};
  }
  function persistRecoverableManualQuizDraft(draft){
    const key=manualQuizDraftStorageKey(),normalized=normalizeManualQuizDraft(draft);if(!key||!normalized.date)return false;
    try{const savedAt=Date.now(),payload=JSON.stringify({version:1,yearId:state.year.id,classId:state.selectedClassId,savedAt,expiresAt:savedAt+MANUAL_QUIZ_DRAFT_TTL_MS,draft:normalized});if(new TextEncoder().encode(payload).byteLength>MANUAL_QUIZ_DRAFT_MAX_BYTES)return false;localStorage.setItem(key,payload);return true;}catch{return false;}
  }
  function restoreRecoverableManualQuizDraft(){
    const key=manualQuizDraftStorageKey();if(!key)return null;
    try{const raw=localStorage.getItem(key);if(!raw)return null;if(new TextEncoder().encode(raw).byteLength>MANUAL_QUIZ_DRAFT_MAX_BYTES){localStorage.removeItem(key);return null;}const saved=JSON.parse(raw),draft=normalizeManualQuizDraft(saved?.draft),valid=saved?.version===1&&saved.yearId===state.year?.id&&saved.classId===state.selectedClassId&&Number(saved.expiresAt)>Date.now()&&draft.date;if(!valid){localStorage.removeItem(key);return null;}return draft;}catch{try{localStorage.removeItem(key);}catch{}return null;}
  }
  function discardRecoverableManualQuizDraft(){clearRecoverableManualQuizDraft();state.drafts.forms.delete('manual-quiz-form');}
  function weeklyCreatorDraftStorageKey(yearId=state.year?.id,classId=state.selectedClassId){return yearId&&classId?`${WEEKLY_CREATOR_DRAFT_KEY_PREFIX}${yearId}:${classId}`:'';}
  function clearRecoverableWeeklyCreatorDraft(yearId=state.year?.id,classId=state.selectedClassId){const key=weeklyCreatorDraftStorageKey(yearId,classId);if(!key)return;try{localStorage.removeItem(key);}catch{}}
  function normalizeWeeklyCreatorDraft(draft){return{title:typeof draft?.title==='string'?draft.title.slice(0,120):'',dueDate:/^\d{4}-\d{2}-\d{2}$/.test(draft?.dueDate||'')?draft.dueDate:'',recurring:draft?.recurring!==false};}
  function persistRecoverableWeeklyCreatorDraft(draft){const key=weeklyCreatorDraftStorageKey(),normalized=normalizeWeeklyCreatorDraft(draft);if(!key||!normalized.dueDate)return false;try{const savedAt=Date.now(),payload=JSON.stringify({version:1,yearId:state.year.id,classId:state.selectedClassId,savedAt,expiresAt:savedAt+WEEKLY_CREATOR_DRAFT_TTL_MS,draft:normalized});if(new TextEncoder().encode(payload).byteLength>WEEKLY_CREATOR_DRAFT_MAX_BYTES)return false;localStorage.setItem(key,payload);return true;}catch{return false;}}
  function restoreRecoverableWeeklyCreatorDraft(){const key=weeklyCreatorDraftStorageKey();if(!key)return null;try{const raw=localStorage.getItem(key);if(!raw)return null;if(new TextEncoder().encode(raw).byteLength>WEEKLY_CREATOR_DRAFT_MAX_BYTES){localStorage.removeItem(key);return null;}const saved=JSON.parse(raw),draft=normalizeWeeklyCreatorDraft(saved?.draft),valid=saved?.version===1&&saved.yearId===state.year?.id&&saved.classId===state.selectedClassId&&Number(saved.expiresAt)>Date.now()&&draft.dueDate;if(!valid){localStorage.removeItem(key);return null;}return draft;}catch{try{localStorage.removeItem(key);}catch{}return null;}}
  function discardRecoverableWeeklyCreatorDraft(){clearRecoverableWeeklyCreatorDraft();state.drafts.forms.delete('weekly-create-form');}
  function normalRecord(item){return Boolean(item&&!item.needsReview&&!item.deletedAt);}
  function dailyHomeworkId(classId,date,studentId){return `daily_${classId}_${date}_${studentId}`;}
  function legacyImportedDailyHomeworkId(classId,date,studentId){return `dailyHomework_${classId}_${date}_${studentId}`;}
  function attendanceDailyId(classId,date,studentId){return `attendance_${classId}_${date}_${studentId}`;}
  const SUBMISSION_STATUS_SCOPES={
    submitted:new Set(['daily','weekly','occasional']),
    forgotten:new Set(['daily','weekly']),
    partialForgotten:new Set(['daily']),
    absent:new Set(['daily','weekly','occasional']),
    unconfirmed:new Set(['daily']),
    unsubmitted:new Set(['daily','weekly','occasional'])
  };
  function submissionStatusAllowed(status,type){return Boolean(SUBMISSION_STATUS_SCOPES[status]?.has(type));}
  async function navigateSafely(action){if(rosterDraftIsDirty()&&state.route==='teacher-settings'&&state.settingsTab==='classes'&&state.classSettingsView==='roster'){const saved=await saveRoster({silent:true,rerender:false});if(!saved)return;action();return;}if(hasUnsavedDraft()&&!window.confirm('入力中の変更が保存されていません。移動しますか？'))return;if(hasUnsavedDraft()){discardRecoverableCleaningDraft();discardRecoverableManualQuizDraft();discardRecoverableWeeklyCreatorDraft();}clearUnsavedDrafts();action();}

  const HELP_TOPICS={
    home:['教師用ホーム','操作するクラスを選び、今日使う機能を開きます。「要対応○人」は確認が必要な児童数です。','児童に渡すときは、画面下の「児童用の提出画面」を押してください。',['最初に上部の「操作中」で現在のクラスを確認します。','大きい機能ボタン、または画面下部の機能名を押します。','週の初めに案内が出たら、今週分の週宿題を作るか選びます。']],
    daily:['毎日の宿題','その日の提出状況と、前回の未解決の忘れ物を確認します。当日は欠席者を除き「提出忘れ」から始まります。','「提出忘れ」の児童名を押すと、ワンタップで提出になります。前回の宿題に未解決の忘れがある場合だけ、前回分と今日の分を選ぶ画面が開きます。',['提出後にもう一度押すと、忘れた・一部忘れたなどへ切り替えられます。「未提出」は先生だけが設定できます。','欠席の日は宿題忘れ・月間回数・勲章の判定に含めません。','児童詳細の「宿題・提出物」から、児童用画面で個別に状態を隠せます。']],
    weekly:['週宿題','毎週または今週限りの宿題を作り、提出状況を記録します。','児童名を押すたびに、提出→忘れた→未提出の順で切り替わります。',['「毎週」にしても年度末まで一括作成しません。','次の月曜日以降に案内が出たら「今週分を作る」を押します。','土曜日の自動忘れを設定すると、金曜日までに未提出の児童を自動で「忘れた」にします。設定した日数以上の欠席児童は免除されます。']],
    records:['児童の記録','児童メモと行動の○を、同じ入口から記録・集計します。','一般級はカテゴリーを選んでから児童を押します。個別支援級は児童を選び、メモと行動の○をまとめて記録します。',['行動の○は、見つけたよい姿の記録です。○がない日は、できなかったという意味ではありません。','期間集計では、記録した○の件数を通知表作成時の材料として確認できます。']],
    memo:['児童メモ','児童を選び、教科とプラス評価タグを選ぶだけで保存できます。','個別支援級では、今期にメモがない教科を上部に表示します。'],
    behavior:['行動の記録','よい姿をカテゴリー別に○で記録し、期間集計のヒートマップで通知表判断の材料を確認します。','カテゴリーを選び、座席表または出席番号順の児童名を押します。',['○がない日は、できなかったという意味ではありません。','同じ児童・カテゴリーは1日1件として数えます。','期間集計の件数だけで評価を自動決定しません。']],
    certificate:['ミニ賞状','児童名を1回押すと「渡した」と記録します。同じ名前をもう一度押すと理由タグの追加や取消ができます。','まず配付の有無だけを素早く記録し、理由は必要なときだけ追加できます。タグは設定の「メモ・賞状の選択肢」から編集できます。'],
    assessment:['ノート評価','児童名を1回押すと、知識・技能、思考・判断・表現、主体的に学習に取り組む態度の3観点をすべてBで記録します。','よくできた観点や気になる観点がある児童だけ、同じ名前をもう一度押して変更します。',['3観点は1つの画面で変更でき、ほかの観点はBのまま残せます。','教科を選ぶと、前期・後期・年間の観点別平均を確認できます。','欠席・未提出は平均に含めず、成績は自動決定しません。']],
    tests:['小テスト','漢字テスト・計算テストを、座席順または出席番号順で直接入力します。','種類・実施日を決め、タッチ入力または直接入力で100点満点の点数を付けます。',['タッチ入力は100・90・80…10点と＋5点で、少ない操作で入力できます。','直接入力では0〜100点の整数を入力できます。','Excelの紙テストは「成績管理」から取り込みます。']],
    grades:['成績管理','Excelの採点表からテスト得点を取り込み、ノート評価と同じ一覧で確認できます。','「Excelのテスト採点表を取り込む」を押し、内容を確認してから登録します。',['テストは得点率、ノートは3観点平均として並びます。','氏名は出席番号を優先し、空白を無視して名簿と結び付けます。','通知表の評定は自動決定しません。教師が判断するための材料です。']],
    occasional:['提出物','登録済みの提出物を一覧で確認し、児童ごとの提出状況を記録します。','「＋ 新しい提出物を作る」から複数の提出物を追加できます。',['提出物カードを選んでから児童名を押します。','緑は提出済み、灰色・赤は未提出です。','回収が終わったら「回収を終える」を押します。']],
    seating:['席替え','列数・行数・空席・印刷用通路と配慮条件を設定して、教室に合う座席表を作ります。','8列×5行なども設定できます。通路は列の間を選ぶと、印刷時に机約1列分の余白になります。',['空席は座席番号として残り、通路は座席数に含めません。','ドラッグ後も満たせていない配慮条件を再計算します。','確定後に「日常画面へ反映」を押すと宿題画面へ反映します。']],
    settings:['設定','4つのカードから、変えたいことを選びます。','クラスと児童、画面と操作、記録の候補、データと安全に分けています。'],
    appearance:['画面と操作','画面表示、児童用表示、アイコン、下部メニューをまとめています。','「画面と児童用の表示」または「下部メニュー」を選びます。',['変更は保存後に反映されます。','下部メニューはすべてのクラスで共通です。']],
    data:['同期・保存・復元','iPadとPCの記録をまとめたり、故障に備えて保存したりします。','普段は「iPadとPCの記録をまとめる」、月に1回は「故障に備えて保存する」を使います。'],
    support:['学習記録','教科と現在の学習単元を確認し、児童ごとの学習記録を入力します。','児童名を押して記録します。学ぶ単元が変わったときは「学習するまとまりを変更」を押します。'],
    student:['児童概要','未解決の宿題・提出物を確認して解決し、メモ・評価・賞状・提出物を追加できます。','概要の未解決件数または機能別タブを押し、確認・追加ボタンから操作します。'],
  };

  function esc(value){return String(value??'').replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));}
  function friendlyTerms(value){return String(value??'').replaceAll('緊急復旧コード','__RECOVERY_CODE__').replaceAll('新年度パスワード','新しいデータ保護パスワード').replaceAll('年度パスワード','データ保護パスワード').replaceAll('教師用PIN','教師画面PIN').replaceAll('復旧コード','緊急復旧コード').replaceAll('__RECOVERY_CODE__','緊急復旧コード').replaceAll('月1回のバックアップ','必要なときのバックアップ').replaceAll('月に1回は','必要なときは').replaceAll('端末を替えるとき・月1回','端末を替えるとき・必要なとき').replaceAll('以前のデータを戻したい場合','保存したデータから再開する場合').replaceAll('保存したバックアップから戻す','保存したバックアップから再開').replaceAll('入力候補・タグ','メモ・賞状の選択肢').replaceAll('机約1列分の余白','氏名欄の約半分幅');}
  function today(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
  function schoolYear(){const d=new Date();return d.getMonth()>=3?d.getFullYear():d.getFullYear()-1;}
  function yearNumberOf(year){const direct=Number(year?.yearNumber);if(Number.isFinite(direct)&&direct>0)return direct;const match=String(year?.label||'').match(/\d{4}/);return match?Number(match[0]):0;}
  function rolloverDue(){return Boolean(state.year&&schoolYear()>yearNumberOf(state.year));}
  function jpDate(value){if(!value)return'';const [y,m,d]=value.split('-').map(Number);return `${y}年${m}月${d}日`;}
  function shortJpDate(value){if(!value)return'';const date=new Date(`${value}T00:00:00`);const days=['日','月','火','水','木','金','土'];return `${date.getMonth()+1}月${date.getDate()}日（${days[date.getDay()]}）`;}
  function moveDate(value,days){const date=new Date(`${value}T00:00:00`);date.setDate(date.getDate()+days);return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
  function daysBetween(later,earlier){return Math.floor((new Date(`${later}T00:00:00`)-new Date(`${earlier}T00:00:00`))/86400000);}
  function currentWeekStart(value=today()){return mondayOf(value);}
  function withinCurrentWeek(value,base=today()){return Boolean(value&&value>=currentWeekStart(base)&&value<=base);}
  function recentMonthStart(value=today()){return moveDate(value,-29);}
  function weekdayLabel(value){const days=['日','月','火','水','木','金','土'];return `${days[new Date(`${value}T00:00:00`).getDay()]}曜日提出分`;}
  function relativeHomeworkLabel(value,base=today()){const age=daysBetween(base,value);if(age===0)return'今日の分';if(age===1)return'きのうの分';if(age===2)return'おとといの分';return weekdayLabel(value);}
  function slashDate(value){const [,month,day]=value.split('-').map(Number);return `${month}/${day}`;}
  function pupilText(standard,kana){return state.pupilKanaMode?kana:standard;}
  function pupilClassName(classItem=selectedClass()){const name=String(classItem?.name||'');if(!state.pupilKanaMode)return name;return name.replace(/([1-6])年([0-9]+)組/g,(_,grade,group)=>`${grade}ねん${group}くみ`);}
  function pupilDateText(value){if(!state.pupilKanaMode)return shortJpDate(value);const date=new Date(`${value}T00:00:00`),days=['にち','げつ','か','すい','もく','きん','ど'];return `${date.getMonth()+1}がつ${date.getDate()}にち（${days[date.getDay()]}）`;}
  function pupilHomeworkDateLabel(value,base=today()){if(!state.pupilKanaMode)return relativeHomeworkLabel(value,base);const age=daysBetween(base,value);if(age===0)return'きょうの ぶん';if(age===1)return'きのうの ぶん';if(age===2)return'おとといの ぶん';const days=['にち','げつ','か','すい','もく','きん','ど'];return `${days[new Date(`${value}T00:00:00`).getDay()]}ようびの ぶん`;}
  function pupilStatusLabel(status){const labels={unconfirmed:['— 未確認','— まだ'],attending:['✓ 出席','✓ いる'],submitted:['✓ 提出','✓ だした'],forgotten:['! 忘れた','! わすれた'],partialForgotten:['△ 一部忘れた','△ すこし わすれた'],unsubmitted:['— 未提出','— まだ'],absent:['— 欠席','— おやすみ'],accommodated:['— 欠席後・対象外','— おやすみの つぎ']};const pair=labels[status]||[status,status];return pupilText(pair[0],pair[1]);}
  function selectedClass(){return state.classes.find(item=>item.id===state.selectedClassId)||state.classes[0]||null;}
  function featureIcon(id){return STANDARD_ICONS[id]||'●';}
  function rewardIconHtml(className='homework-medal'){return`<span class="${className}" title="直近1か月の設定条件を達成" aria-label="直近1か月の設定条件を達成">🏅</span>`;}
  function isSupportClass(classItem){return classItem?.isSupport??Boolean(classItem?.isOwn&&state.year?.mode==='support');}
  function classSubjects(classItem){return Array.isArray(classItem?.recordSubjects)&&classItem.recordSubjects.length?classItem.recordSubjects:SUBJECTS;}
  function normalizeStudentName(value){return String(value||'').normalize('NFKC').replace(/[\s　・･.,、。]/g,'').toLowerCase();}
  function studentSupportSubjects(row,classItem){
    const configured=row?.enrollment?.supportSubjects;
    return Array.isArray(configured)&&configured.length?configured.filter(subject=>classSubjects(classItem).includes(subject)):classSubjects(classItem);
  }
  function contrastColor(hex){const raw=String(hex||'').replace('#',''),value=raw.length===3?raw.split('').map(x=>x+x).join(''):raw,channels=[0,2,4].map(index=>(parseInt(value.slice(index,index+2),16)||0)/255).map(channel=>channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4),luminance=.2126*channels[0]+.7152*channels[1]+.0722*channels[2],white=1.05/(luminance+.05),dark=(luminance+.05)/.058;return dark>=white?'#17202b':'#ffffff';}
  function validColor(value){return /^#[0-9a-f]{6}$/i.test(String(value||'').trim());}
  function applyClassTheme(classItem){
    const color=classItem?.color||'#397257';
    const text=contrastColor(color);
    document.documentElement.style.setProperty('--class-color',color);
    document.documentElement.style.setProperty('--class-text',text);
    document.documentElement.style.setProperty('--action',color);
    document.documentElement.style.setProperty('--action-text',text);
    document.querySelector('meta[name="theme-color"]').setAttribute('content',color);
  }
  let usageBuffer={},usageFlushTimer=null,usageFlushChain=Promise.resolve(),usageLastRoute='';
  function safeUsageKey(value,fallback='unknown'){
    const key=String(value||'').toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'').slice(0,64);
    return key||fallback;
  }
  function usageActionName(element){
    const explicit=element.closest?.('[data-usage-action]')?.dataset.usageAction;
    if(explicit)return safeUsageKey(explicit);
    const target=element.closest?.('button,a,input,select,summary');
    if(!target||target.closest('[data-usage-ignore]'))return null;
    const safeValues={tool:['daily','weekly','certificate','records','assessment','tests','grades','occasional','seating','reports','support'],footerTool:FOOTER_ITEMS.map(([id])=>id),settingsRoute:['appearance','footer','usage','classes','records','safety','data','year','tags','prompt'],guideTab:['classes','operation','records','safety','help']};
    for(const [key,allowed] of Object.entries(safeValues)){const value=target.dataset?.[key];if(value&&allowed.includes(value))return`${key}-${value}`;}
    const id=String(target.id||'');if(/password|passcode|pin|secret|recovery|file/i.test(id))return'protected-control';if(/^[a-z][a-z-]{1,47}$/.test(id))return`id-${id}`;
    const dataKey=Object.keys(target.dataset||{}).find(key=>!['studentId','toolStudent','recordId'].includes(key));
    if(dataKey)return`control-${safeUsageKey(dataKey)}`;
    if(target.matches('summary'))return'open-details';
    return target.matches('select,input')?'change-control':'button';
  }
  function recordUsage(kind,key){
    if(!state.usageStatsEnabled||!['screens','actions','errors'].includes(kind))return;
    const day=today(),route=safeUsageKey(state.route,'unknown'),safeKey=safeUsageKey(key);
    if(route!==usageLastRoute){usageLastRoute=route;const screenKey=`${day}|screens|${route}`;usageBuffer[screenKey]=(usageBuffer[screenKey]||0)+1;}
    const bufferKey=`${day}|${kind}|${kind==='actions'?`${route}--${safeKey}`:safeKey}`;
    usageBuffer[bufferKey]=(usageBuffer[bufferKey]||0)+1;
    clearTimeout(usageFlushTimer);usageFlushTimer=setTimeout(flushUsageStats,1500);
  }
  function captureUsageEvent(event){const action=usageActionName(event.target);if(action)recordUsage('actions',action);}
  async function flushUsageStats(){
    clearTimeout(usageFlushTimer);usageFlushTimer=null;
    const queued=usageBuffer;usageBuffer={};if(!Object.keys(queued).length)return;
    usageFlushChain=usageFlushChain.then(async()=>{
      const stored=await ClassDB.getMeta(USAGE_STATS_KEY,{version:1,days:{}}),stats=stored&&stored.version===1?stored:{version:1,days:{}};
      for(const [compound,count] of Object.entries(queued)){const [day,kind,key]=compound.split('|');const bucket=stats.days[day]||(stats.days[day]={screens:{},actions:{},errors:{}});bucket[kind][key]=(bucket[kind][key]||0)+count;}
      const cutoff=new Date();cutoff.setDate(cutoff.getDate()-USAGE_RETENTION_DAYS);const cutoffKey=`${cutoff.getFullYear()}-${String(cutoff.getMonth()+1).padStart(2,'0')}-${String(cutoff.getDate()).padStart(2,'0')}`;
      for(const day of Object.keys(stats.days))if(day<cutoffKey)delete stats.days[day];
      await ClassDB.setMeta(USAGE_STATS_KEY,stats);
    }).catch(error=>{console.error('利用状況を保存できませんでした',error);});
    return usageFlushChain;
  }
  async function clearUsageStats(){usageBuffer={};usageLastRoute='';await usageFlushChain;await ClassDB.setMeta(USAGE_STATS_KEY,{version:1,days:{}});}
  function usageStatsSummary(stats,days=30){
    const cutoff=new Date();cutoff.setDate(cutoff.getDate()-(days-1));const cutoffKey=`${cutoff.getFullYear()}-${String(cutoff.getMonth()+1).padStart(2,'0')}-${String(cutoff.getDate()).padStart(2,'0')}`,totals={screens:{},actions:{},errors:{}};
    for(const [day,bucket] of Object.entries(stats?.days||{})){if(day<cutoffKey)continue;for(const kind of Object.keys(totals))for(const [key,count] of Object.entries(bucket[kind]||{}))totals[kind][key]=(totals[kind][key]||0)+Number(count||0);}
    const sorted=kind=>Object.entries(totals[kind]).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
    return{days,totals,screenRows:sorted('screens'),actionRows:sorted('actions'),errorCount:sorted('errors').reduce((sum,row)=>sum+row[1],0)};
  }
  let nativeValidationCounter=0;
  function nativeValidationMessage(field){
    const validity=field?.validity||{};
    if(validity.valueMissing)return'この項目を入力してください。';
    if(validity.typeMismatch)return'入力形式を確認してください。';
    if(validity.patternMismatch)return field.classList?.contains('pin-input')?'数字6桁で入力してください。':'指定された形式で入力してください。';
    if(validity.tooShort)return`${field.minLength}文字以上で入力してください。`;
    if(validity.tooLong)return`${field.maxLength}文字以内で入力してください。`;
    if(validity.rangeUnderflow)return`${field.min}以上で入力してください。`;
    if(validity.rangeOverflow)return`${field.max}以下で入力してください。`;
    if(validity.stepMismatch||validity.badInput)return'入力できる数値や日付を確認してください。';
    return field.validationMessage||'入力内容を確認してください。';
  }
  function clearNativeFieldProblem(field){
    const messageId=field?.dataset?.nativeValidationMessage;if(!messageId)return;
    document.getElementById(messageId)?.remove();delete field.dataset.nativeValidationMessage;field.removeAttribute('aria-invalid');
    const described=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==messageId);
    if(described.length)field.setAttribute('aria-describedby',described.join(' '));else field.removeAttribute('aria-describedby');
  }
  function showNativeFieldProblem(field){
    if(!field?.matches?.('input,select,textarea')||field.validity?.valid)return;
    clearNativeFieldProblem(field);const message=document.createElement('small'),messageId=`field-validation-${++nativeValidationCounter}`;
    message.id=messageId;message.className='field-validation-message';message.dataset.nativeValidation='';message.setAttribute('role','alert');message.textContent=nativeValidationMessage(field);field.insertAdjacentElement('afterend',message);
    field.dataset.nativeValidationMessage=messageId;field.setAttribute('aria-invalid','true');const described=new Set((field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));described.add(messageId);field.setAttribute('aria-describedby',[...described].join(' '));
  }
  const formFieldProblemCleanup=new WeakMap();
  function showFormFieldProblem(errorTarget,fields,message){
    const error=typeof errorTarget==='string'?document.getElementById(errorTarget):errorTarget,targets=[...new Set((fields||[]).filter(Boolean))];if(!error||!targets.length)return;
    formFieldProblemCleanup.get(error)?.();const markers=[];
    const clear=()=>{for(const marker of markers)marker.remove();for(const field of targets){field.removeEventListener('input',clear);field.removeEventListener('change',clear);field.removeEventListener('click',clear);field.removeAttribute('aria-invalid');const ids=(field.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==error.id);if(ids.length)field.setAttribute('aria-describedby',ids.join(' '));else field.removeAttribute('aria-describedby');}error.textContent='';formFieldProblemCleanup.delete(error);};
    for(const field of targets){const marker=document.createElement('small');marker.className='field-validation-marker';marker.textContent='要確認';marker.setAttribute('aria-hidden','true');field.insertAdjacentElement?.('afterend',marker)||field.after?.(marker);markers.push(marker);field.setAttribute('aria-invalid','true');const ids=new Set((field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));if(error.id)ids.add(error.id);if(ids.size)field.setAttribute('aria-describedby',[...ids].join(' '));for(const type of ['input','change','click'])field.addEventListener(type,clear,{once:true});}
    formFieldProblemCleanup.set(error,clear);error.setAttribute?.('role','alert');error.textContent=message;const focusTarget=targets[0].matches?.('input,select,textarea,button,[tabindex]')?targets[0]:targets[0].querySelector?.('input:not(:disabled),select:not(:disabled),textarea:not(:disabled),button:not(:disabled),[tabindex]');focusTarget?.focus?.();
  }
  function showToast(message){toastElement.innerHTML=`<span>${esc(friendlyTerms(message))}</span>`;toastElement.classList.remove('with-action');toastElement.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toastElement.classList.remove('show'),2202);}
  function showUndoToast(message,undo){toastElement.innerHTML=`<span>${esc(message)}</span><button type="button" data-usage-action="undo" aria-label="直前の変更を元に戻す">元に戻す</button>`;toastElement.classList.add('show','with-action');clearTimeout(showToast.timer);const button=toastElement.querySelector('button');let available=true;button.addEventListener('click',async()=>{if(!available)return;available=false;button.disabled=true;try{await undo();toastElement.classList.remove('show','with-action');showToast('元に戻しました');}catch(error){console.error(error);available=true;button.disabled=false;toastElement.querySelector('span').textContent='元に戻せませんでした。もう一度お試しください';}});showToast.timer=setTimeout(()=>{available=false;toastElement.classList.remove('show','with-action');},10000);}
  function markFeedback(studentId,status){state.feedback={studentId,status,until:Date.now()+700};}
  function feedbackClass(studentId){const item=state.feedback;if(!item||item.studentId!==studentId||Date.now()>item.until)return'';return` just-updated feedback-${item.status||'changed'}`;}
  function closeDialog(options={}){const form=dialog.querySelector('form');if(form&&!options.keepDraft)clearFormDraft(form);if(dialog.open)dialog.close();if(!options.keepContents)dialog.innerHTML='';dialog.className='app-dialog';}
  function requestDialogClose(){
    const form=dialog.querySelector('form');
    if(form&&state.drafts.forms.has(formDraftKey(form))&&!window.confirm('入力中の変更が保存されていません。閉じますか？'))return false;
    if(form)clearFormDraft(form);
    closeDialog();
    return true;
  }
  dialog.addEventListener('cancel',event=>{event.preventDefault();requestDialogClose();});
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.dispatchEvent(new Event('cancel',{cancelable:true}));});
  function openDialog(html,variant=''){dialog.className=`app-dialog ${variant}`.trim();dialog.innerHTML=`<div class="dialog-body">${friendlyTerms(html)}</div>`;const heading=dialog.querySelector('h1,h2,h3');if(heading){heading.id=heading.id||'app-dialog-title';dialog.setAttribute('aria-labelledby',heading.id);}else dialog.removeAttribute('aria-labelledby');dialog.showModal();}
  function bytesToBase64(bytes){let binary='';bytes.forEach(byte=>binary+=String.fromCharCode(byte));return btoa(binary);}
  function base64ToBytes(value){return Uint8Array.from(atob(value),char=>char.charCodeAt(0));}
  async function hashSecret(secret,saltBase64,iterations=AUTH_ITERATIONS){
    const encoder=new TextEncoder();
    const key=await crypto.subtle.importKey('raw',encoder.encode(secret),'PBKDF2',false,['deriveBits']);
    const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:base64ToBytes(saltBase64),iterations,hash:'SHA-256'},key,256);
    return bytesToBase64(new Uint8Array(bits));
  }
  async function createVerifier(secret){const salt=crypto.getRandomValues(new Uint8Array(16));const saltBase64=bytesToBase64(salt);return{salt:saltBase64,iterations:AUTH_ITERATIONS,hash:await hashSecret(secret,saltBase64)};}
  async function verifySecret(secret,verifier){if(!verifier)return false;const hash=await hashSecret(secret,verifier.salt,verifier.iterations);let diff=hash.length^verifier.hash.length;for(let i=0;i<Math.min(hash.length,verifier.hash.length);i++)diff|=hash.charCodeAt(i)^verifier.hash.charCodeAt(i);return diff===0;}
  function recoveryCode(){const bytes=crypto.getRandomValues(new Uint8Array(15));const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let value='';bytes.forEach(byte=>value+=chars[byte%chars.length]);return value.match(/.{1,5}/g).join('-');}
  function restorePinAttempts(){try{const saved=JSON.parse(localStorage.getItem(PIN_ATTEMPT_KEY)||'null');if(saved?.yearId===state.year?.id){state.pinFailures=Number(saved.failures)||0;state.pinLockedUntil=Number(saved.lockedUntil)||0;}else localStorage.removeItem(PIN_ATTEMPT_KEY);}catch{localStorage.removeItem(PIN_ATTEMPT_KEY);}}
  function savePinAttempts(){if(!state.pinFailures&&Date.now()>=state.pinLockedUntil){localStorage.removeItem(PIN_ATTEMPT_KEY);return;}localStorage.setItem(PIN_ATTEMPT_KEY,JSON.stringify({yearId:state.year?.id,failures:state.pinFailures,lockedUntil:state.pinLockedUntil}));}

  async function loadState(){
    if(!window.indexedDB)throw new Error('このブラウザでは端末内保存を利用できません。SafariまたはChromeの通常モードで開いてください。');
    if(!window.crypto?.subtle)throw new Error('暗号化機能を利用できません。GitHub PagesのURL（https://）から開いてください。');
    await ClassDB.open();
    await purgeExpiredTrash();
    await reconcileLegacyDailyHomeworkIds();
    await migrateAttendanceRecordsV155();
    state.usageStatsEnabled=Boolean(await ClassDB.getMeta(USAGE_ENABLED_KEY,true));
    state.theme=await ClassDB.getMeta('themePreference',window.matchMedia?.('(prefers-color-scheme: dark)').matches?'dark':'light');
    state.iconMode=await ClassDB.getMeta('featureIconMode','standard');
    state.emojiIcons={...DEFAULT_EMOJI_ICONS,...await ClassDB.getMeta('featureEmojiIcons',{})};
    state.rewardIcon=await ClassDB.getMeta('homeworkRewardIcon','🏅');
    const savedTestThresholds=await ClassDB.getMeta('testGradeThresholds',null);state.testGradeThresholds=savedTestThresholds&&['A','B+','B','B-'].every(key=>savedTestThresholds[key]&&typeof savedTestThresholds[key]==='object')?savedTestThresholds:null;
    const legacyMonthly=await ClassDB.getMeta('showMonthlyForgotten',true),savedPupilOverview=await ClassDB.getMeta('pupilOverviewVisibility',{});
    state.pupilOverviewVisibility={daily:true,weekly:true,occasional:true,monthly:legacyMonthly,reward:true,...savedPupilOverview};
    state.showMonthlyForgotten=state.pupilOverviewVisibility.monthly;
    state.pupilMonthlyCountMode=await ClassDB.getMeta('pupilMonthlyCountMode','forgotten')==='submitted'?'submitted':'forgotten';
    state.pupilKanaMode=Boolean(await ClassDB.getMeta('pupilKanaMode',false));
    state.footerLayout=normalizeFooterLayout(await ClassDB.getMeta('footerLayout',DEFAULT_FOOTER_LAYOUT));
    state.pcPinlessMode=Boolean(await ClassDB.getMeta('pcPinlessMode',false));
    const savedInformationMode=await ClassDB.getMeta('informationMode',null),legacyExplanations=await ClassDB.getMeta('showExplanations',true);
    state.informationMode=['compact','standard','detailed'].includes(savedInformationMode)?savedInformationMode:(legacyExplanations?'standard':'compact');state.showExplanations=state.informationMode!=='compact';state.rosterDensity=await ClassDB.getMeta('rosterDensity','auto');state.onboardingStep=Number(await ClassDB.getMeta('onboardingStep',0));
    applyTheme();
    const activeYearId=await ClassDB.getMeta('activeYearId');
    state.year=activeYearId?await ClassDB.get('years',activeYearId):null;
    if(!state.year){renderSetup();return;}
    restorePinAttempts();
    state.classes=(await ClassDB.getAllByIndex('classes','yearId',state.year.id)).sort((a,b)=>(b.isOwn-a.isOwn)||(a.order-b.order));
    // A year without active classes is a valid state after the last class was
    // moved to the trash.  Do not treat it as a brand-new installation: doing
    // so would erase the trash and every other year on the next launch.
    if(!state.classes.length){
      state.selectedClassId=null;
      state.settingsTab='classes';
      state.classSettingsView='list';
      requireTeacher(renderSettings);
      return;
    }
    state.selectedClassId=await ClassDB.getMeta('selectedClassId',state.classes[0]?.id||null);
    state.lastBackupAt=await ClassDB.getMeta('lastBackupAt',null);state.lastSyncAt=await ClassDB.getMeta('lastSyncAt',null);state.backupDismissedUntil=await ClassDB.getMeta('backupDismissedUntil',null);
    if(!state.classes.some(item=>item.id===state.selectedClassId))state.selectedClassId=state.classes[0]?.id||null;
    // 掃除機能は画面から引退したが、既存データと下書きは互換性のため削除しない。
    // Shared/touch devices always restart in the pupil-safe screen.  A teacher
    // opens the teacher area explicitly and authenticates from there.  Keep
    // the opt-in desktop-only PIN bypass behavior for staff-room PCs.
    if(pcPinlessEligible()){requireTeacher(renderHome);return;}
    await renderPupil('all');
  }

  async function purgeExpiredTrash(){const now=ClassDB.now(),expired=(await ClassDB.getAll('trash')).filter(item=>item.purgeAfter&&item.purgeAfter<now);for(const item of expired)await ClassDB.remove('trash',item.id);}

  async function reloadStateFromDb(){
    state.theme=await ClassDB.getMeta('themePreference',window.matchMedia?.('(prefers-color-scheme: dark)').matches?'dark':'light');state.iconMode=await ClassDB.getMeta('featureIconMode','standard');state.emojiIcons={...DEFAULT_EMOJI_ICONS,...await ClassDB.getMeta('featureEmojiIcons',{})};state.rewardIcon=await ClassDB.getMeta('homeworkRewardIcon','🏅');
    const thresholds=await ClassDB.getMeta('testGradeThresholds',null);state.testGradeThresholds=thresholds&&['A','B+','B','B-'].every(key=>thresholds[key]&&typeof thresholds[key]==='object')?thresholds:null;const monthly=await ClassDB.getMeta('showMonthlyForgotten',true),overview=await ClassDB.getMeta('pupilOverviewVisibility',{});state.pupilOverviewVisibility={daily:true,weekly:true,occasional:true,monthly,reward:true,...overview};state.showMonthlyForgotten=state.pupilOverviewVisibility.monthly;state.pupilMonthlyCountMode=await ClassDB.getMeta('pupilMonthlyCountMode','forgotten')==='submitted'?'submitted':'forgotten';state.pupilKanaMode=Boolean(await ClassDB.getMeta('pupilKanaMode',false));state.footerLayout=normalizeFooterLayout(await ClassDB.getMeta('footerLayout',DEFAULT_FOOTER_LAYOUT));state.pcPinlessMode=Boolean(await ClassDB.getMeta('pcPinlessMode',false));
    state.usageStatsEnabled=Boolean(await ClassDB.getMeta(USAGE_ENABLED_KEY,true));
    const info=await ClassDB.getMeta('informationMode',null),legacyExplanations=await ClassDB.getMeta('showExplanations',true);state.informationMode=['compact','standard','detailed'].includes(info)?info:(legacyExplanations?'standard':'compact');state.showExplanations=state.informationMode!=='compact';state.rosterDensity=await ClassDB.getMeta('rosterDensity','auto');state.onboardingStep=Number(await ClassDB.getMeta('onboardingStep',0));state.year=await ClassDB.get('years',await ClassDB.getMeta('activeYearId'));state.classes=state.year?(await ClassDB.getAllByIndex('classes','yearId',state.year.id)).sort((a,b)=>(b.isOwn-a.isOwn)||(a.order-b.order)):[];state.selectedClassId=await ClassDB.getMeta('selectedClassId',state.classes[0]?.id||null);if(!state.classes.some(item=>item.id===state.selectedClassId))state.selectedClassId=state.classes[0]?.id||null;state.lastBackupAt=await ClassDB.getMeta('lastBackupAt',null);state.lastSyncAt=await ClassDB.getMeta('lastSyncAt',null);state.backupDismissedUntil=await ClassDB.getMeta('backupDismissedUntil',null);applyTheme();return state;
  }

  function setupStartGuideHtml(){
    const pc=isDesktopDevice();
    if(pc)return `<section class="welcome-card setup-start-guide"><span class="setup-kicker">最初の準備：PC</span><h1>PCでクラスを準備します</h1><p>先にこのPCでクラス設定と名簿を用意し、そのあとiPadへ受け渡します。iPadで最初から名簿を作る必要はありません。</p><ol class="setup-flow-list"><li><strong>この画面でクラス・教師画面PIN・データ保護パスワードを保存</strong></li><li><strong>次の画面で名簿を貼り付け</strong><span>座席は必要なときだけ設定します。</span></li><li><strong>名簿画面からiPad用の受け渡しコードを作る</strong><span>作ったコードをTeams本文などへ貼ります。</span></li></ol><div class="button-row section"><button type="button" class="button primary" id="setup-start-pc">クラス設定を始める ▶</button></div></section>`;
    return `<section class="welcome-card setup-start-guide"><span class="setup-kicker">最初の準備：iPad</span><h1>PCで準備したクラスを受け取ります</h1><p>PCで作ったクラス設定・名簿を、このiPadへまとめて受け取れます。</p><ol class="setup-flow-list"><li><strong>Teams本文などで、PCからの受け渡しコードを開く</strong></li><li><strong>「PCからクラスを受け取る」を押し、コードを貼り付ける</strong></li><li><strong>PCと同じデータ保護パスワードを入力して、年度・人数を確認</strong></li></ol><div class="button-row section"><button type="button" class="button primary large-action" id="setup-receive-pc">PCからクラスを受け取る ▶</button></div><details class="setup-existing"><summary>PCを使わず、このiPadだけでクラスを作る場合</summary><p class="muted small">このiPadで年度・クラス・名簿を順に登録します。</p><button type="button" class="button" id="setup-start-local">このiPadでクラス設定を始める ▶</button></details></section>`;
  }

  function renderSetup(){
    state.route='setup';
    const sy=schoolYear();
    applyClassTheme({color:'#397257'});
    app.innerHTML=friendlyTerms(`
      <div class="app-shell">
        ${headerHtml('初回設定','',false,false)}
      <main class="page narrow">
          ${setupStartGuideHtml()}
          <div class="setup-steps"><span class="step active"></span><span class="step"></span></div>
          <details class="setup-local-fallback" id="setup-manual" ${isDesktopDevice()?'open':''}><summary>${isDesktopDevice()?'クラス設定を入力する':'このiPadでクラスを作る'}</summary><p class="muted">上から順に入力してください。「通常はそのままでよい」と書かれた項目は、必要な場合だけ変更します。</p>
          <form id="setup-form" class="panel setup-form">
            <section class="setup-block"><h2><span>1</span> クラスを登録</h2><div class="form-grid">
            <div class="field"><label for="setup-year">年度</label><input class="input" id="setup-year" type="number" min="2020" max="2100" value="${sy}" required></div>
            <div class="field"><label for="setup-mode">クラスの種類</label><select class="select" id="setup-mode"><option value="general">一般級</option><option value="support">個別支援級</option></select></div>
            <div class="field" id="setup-general-name"><label>一般級の学年・組</label><div class="inline-class-name"><select class="select" id="setup-grade" required><option value="">学年</option>${[1,2,3,4,5,6].map(n=>`<option value="${n}">${n}年</option>`).join('')}</select><input class="input" id="setup-group" value="" placeholder="例：2" aria-label="組" required><span>組</span></div></div>
            <div class="field" id="setup-support-name" hidden><label for="setup-class">個別支援級の名前</label><input class="input" id="setup-class" value="" placeholder="例：ひまわり"></div>
            <div class="field full"><span class="field-label">クラスカラー</span><div class="color-choices" id="setup-colors">${colorButtons('#397257')}</div></div>
            </div></section>
            <details class="setup-optional"><summary>学校の期間を確認する <small>通常はそのままで大丈夫です</small></summary><div class="form-grid section">
              <div class="field"><label for="setup-start">年度開始日</label><input class="input" id="setup-start" type="date" value="${sy}-04-01" required></div>
              <div class="field"><label for="setup-term">前期終了日</label><input class="input" id="setup-term" type="date" value="${sy}-10-10" required></div>
              <div class="field"><label for="setup-end">後期終了日</label><input class="input" id="setup-end" type="date" value="${sy+1}-03-31" required></div>
            </div></details>
            <section class="setup-block"><h2><span>2</span> 先生用の番号を決める</h2><p class="muted small">児童用画面から教師ホームへ戻るときに使います。数字6桁を決めてください。</p><div class="form-grid">
            <div class="field"><label for="setup-pin">教師画面PIN（6桁）</label><input class="input pin-input" id="setup-pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="new-password" required></div>
            <div class="field"><label for="setup-pin2">PIN確認</label><input class="input pin-input" id="setup-pin2" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="new-password" required></div>
            </div></section>
            <section class="setup-block"><h2><span>3</span> 保存データを守る言葉を決める</h2><p class="muted small">月1回のバックアップや、iPadとPCの記録をまとめるときに使います。普段の画面移動では入力しません。</p><div class="form-grid">
            <div class="field"><label for="setup-password">データ保護パスワード</label><input class="input" id="setup-password" type="password" autocomplete="new-password" minlength="8" required></div>
            <div class="field"><label for="setup-password2">パスワード確認</label><input class="input" id="setup-password2" type="password" autocomplete="new-password" minlength="8" required></div>
            <div class="field full"><p class="muted small">PCログイン時のパスワードのように、自分には覚えやすく、ほかの人には推測されにくい8文字以上がおすすめです。</p></div>
            <div class="field full"><label for="setup-hint">忘れたときのヒント（児童名などは入れない）</label><input class="input" id="setup-hint"></div>
            </div></section>
            <div class="field full setup-submit"><p class="error" id="setup-error" role="alert"></p><button class="button primary large-action" type="submit">保存して児童登録へ進む</button><p class="muted small">次の画面で、緊急時に使うコードを一度だけ保存します。</p></div>
          </form></details>
          <details class="setup-existing setup-restore-panel"><summary>保存したデータから再開する場合</summary><div class="button-row section"><button type="button" class="button" id="setup-restore">保存したバックアップから再開</button><button type="button" class="button" id="setup-legacy-check">以前の形式のデータを確認</button></div></details>
        </main>
      </div>`);
    wireColorChoices(document.getElementById('setup-colors'));
    const toggleSetupClass=()=>{const support=document.getElementById('setup-mode').value==='support';document.getElementById('setup-general-name').hidden=support;document.getElementById('setup-support-name').hidden=!support;document.getElementById('setup-group').required=!support;document.getElementById('setup-class').required=support;};document.getElementById('setup-mode').addEventListener('change',toggleSetupClass);toggleSetupClass();
    document.getElementById('setup-restore').addEventListener('click',openPasswordRecovery);
    document.getElementById('setup-receive-pc')?.addEventListener('click',openSetupTransferReceive);
    document.getElementById('setup-start-pc')?.addEventListener('click',()=>{const manual=document.getElementById('setup-manual');manual.open=true;manual.scrollIntoView({behavior:'smooth',block:'start'});document.getElementById('setup-year')?.focus({preventScroll:true});});
    document.getElementById('setup-start-local')?.addEventListener('click',()=>{const manual=document.getElementById('setup-manual');manual.open=true;manual.scrollIntoView({behavior:'smooth',block:'start'});document.getElementById('setup-year')?.focus({preventScroll:true});});
    document.getElementById('setup-legacy-check').addEventListener('click',()=>{const legacy=LegacyMigration.fromStorage();showToast(legacy.length?`${legacy.length}件の旧データが見つかりました。初期設定後に移行できます`:'旧データは見つかりませんでした');});
    document.getElementById('setup-form').addEventListener('submit',prepareSetup);
  }

  function applyTheme(){document.documentElement.dataset.theme=state.theme;document.documentElement.dataset.information=state.informationMode;document.documentElement.dataset.explanations=state.informationMode==='compact'?'false':'true';document.querySelectorAll('[data-theme-toggle]').forEach(button=>{button.textContent=state.theme==='dark'?'☀':'☾';button.setAttribute('aria-label',state.theme==='dark'?'ライトモードに切り替え':'ダークモードに切り替え');button.title=button.getAttribute('aria-label');});}
  async function toggleTheme(){state.theme=state.theme==='dark'?'light':'dark';applyTheme();await ClassDB.setMeta('themePreference',state.theme);showToast(state.theme==='dark'?'ダークモードにしました':'ライトモードにしました');}

  function colorButtons(selected){return COLORS.map(color=>`<button type="button" class="color-choice" style="--swatch:${color}" data-color="${color}" aria-label="色を選択" aria-pressed="${color===selected}"></button>`).join('')+`<input class="input color-code" type="text" value="${selected}" aria-label="カラーコード" data-color-code>`;}
  function wireColorChoices(container){
    const code=container.querySelector('[data-color-code]');
    container.querySelectorAll('[data-color]').forEach(button=>button.addEventListener('click',()=>{
      container.querySelectorAll('[data-color]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
      code.value=button.dataset.color;
    }));
    code.addEventListener('input',()=>container.querySelectorAll('[data-color]').forEach(item=>item.setAttribute('aria-pressed','false')));
  }

  async function prepareSetup(event){
    event.preventDefault();
    const error=document.getElementById('setup-error');
    const passwordField=document.getElementById('setup-password'),password2Field=document.getElementById('setup-password2'),pinField=document.getElementById('setup-pin'),pin2Field=document.getElementById('setup-pin2'),yearField=document.getElementById('setup-year'),startField=document.getElementById('setup-start'),termField=document.getElementById('setup-term'),endField=document.getElementById('setup-end');
    const password=passwordField.value,password2=password2Field.value,pin=pinField.value,pin2=pin2Field.value,yearNumber=Number(yearField.value),start=startField.value,term=termField.value,end=endField.value;
    if(password!==password2){showFormFieldProblem(error,[passwordField,password2Field],'パスワードが一致しません。2つの欄を確認してください。');return;}
    if(password.length<8){showFormFieldProblem(error,[passwordField],'パスワードは8文字以上にしてください。');return;}
    if(pin!==pin2){showFormFieldProblem(error,[pinField,pin2Field],'教師画面PINが一致しません。2つの欄を確認してください。');return;}
    if(!/^\d{6}$/.test(pin)){showFormFieldProblem(error,[pinField],'教師画面PINは数字6桁で設定してください。');return;}
    if(!(start<=term&&term<=end)){const early=term<start;showFormFieldProblem(error,[early?termField:endField],early?'前期終了日には、年度開始日以降の日付を選んでください。':'後期終了日には、前期終了日以降の日付を選んでください。');return;}
    error.textContent='';
    const code=recoveryCode();
    const mode=document.getElementById('setup-mode').value,gradeLevel=mode==='general'?Number(document.getElementById('setup-grade').value):null,group=mode==='general'?document.getElementById('setup-group').value.trim():'',className=mode==='support'?document.getElementById('setup-class').value.trim():`${gradeLevel}年${group}組`;
    if((mode==='general'&&(!gradeLevel||!group))||(mode==='support'&&!className)){showFormFieldProblem(error,mode==='general'?[document.getElementById('setup-grade'),document.getElementById('setup-group')]:[document.getElementById('setup-class')],mode==='general'?'学年と組を入力してください。':'クラス名を入力してください。');return;}
    state.setupDraft={
      year:{id:ClassDB.uid('year'),label:`${yearNumber}年度`,yearNumber,startDate:start,firstTermEnd:term,endDate:end,mode:document.getElementById('setup-mode').value,passwordHint:document.getElementById('setup-hint').value.trim(),auth:await createVerifier(password),pinAuth:await createVerifier(pin),recoveryAuth:await createVerifier(code),recoverySecretProtected:await protectText(code,password)},
      classItem:{id:ClassDB.uid('class'),name:className,gradeLevel,color:document.querySelector('[data-color-code]').value.trim(),isOwn:true,isSupport:mode==='support',recordSubjects:[...SUBJECTS],order:0},
      code,secret:password
    };
    if(!validColor(state.setupDraft.classItem.color)){showFormFieldProblem(error,[document.querySelector('#setup-colors [data-color-code]')],'カラーコードは #397257 のように入力してください。');state.setupDraft=null;return;}
    renderRecoveryConfirmation();
  }

  function renderRecoveryConfirmation(){
    state.route='setup-recovery';
    const {code}=state.setupDraft;
    app.innerHTML=`
      <div class="app-shell">${headerHtml('緊急復旧コード','',false,false)}
      <main class="page narrow"><div class="setup-steps"><span class="step active"></span><span class="step active"></span></div>
        <h1>緊急復旧コードを別に保管</h1><p class="muted">データ保護パスワードを忘れたときに使います。端末やバックアップと別の場所へ保管してください。</p>
        <section class="panel"><p class="field-label">${esc(state.setupDraft.year.label)} 緊急復旧コード</p><p style="font-size:1.35rem;letter-spacing:.08em;font-weight:600;word-break:break-all">${esc(code)}</p>
          <div class="button-row"><button type="button" class="button" id="copy-code">コピー</button><button type="button" class="button" id="save-code">TXT保存</button><button type="button" class="button" id="print-code">印刷</button></div>
        </section>
        <form id="recovery-form" class="panel"><div class="field"><label for="recovery-confirm">保管したコードを再入力</label><input class="input" id="recovery-confirm" autocomplete="off" required></div><p class="error" id="recovery-error" role="alert"></p><div class="button-row end"><button type="button" class="button" id="setup-back">戻る</button><button type="submit" class="button primary">設定を完了</button></div></form>
      </main>${teacherFooter('home')}</div>`;
    document.getElementById('copy-code').addEventListener('click',async()=>{await navigator.clipboard.writeText(code);showToast('緊急復旧コードをコピーしました');});
    document.getElementById('save-code').addEventListener('click',()=>downloadText(`クラス支援_${state.setupDraft.year.label}_緊急復旧コード.txt`,`${state.setupDraft.year.label}\n緊急復旧コード: ${code}\nパスワードヒント: ${state.setupDraft.year.passwordHint||'（なし）'}\n`));
    document.getElementById('print-code').addEventListener('click',()=>window.print());
    document.getElementById('setup-back').addEventListener('click',renderSetup);
    document.getElementById('recovery-form').addEventListener('submit',completeSetup);
  }

  async function completeSetup(event){
    event.preventDefault();
    const field=document.getElementById('recovery-confirm'),input=field.value.trim().toUpperCase(),error=document.getElementById('recovery-error');
    if(input!==state.setupDraft.code){showFormFieldProblem(error,[field],'緊急復旧コードが一致しません。保管したコードを確認してください。');return;}
    const year=await ClassDB.put('years',state.setupDraft.year);
    const classItem=await ClassDB.put('classes',{...state.setupDraft.classItem,yearId:year.id});
    await ClassDB.setMeta('activeYearId',year.id);
    await ClassDB.setMeta('selectedClassId',classItem.id);
    await ClassDB.setMeta('lastMode','teacher');
    await ClassDB.setMeta('onboardingStep',2);
    state.year=year;state.classes=[classItem];state.selectedClassId=classItem.id;state.setupDraft=null;state.onboardingStep=2;
    unlockTeacher();
    state.settingsTab='classes';state.classSettingsView='roster';state.rosterDraft=[{number:1,name:'',grade:classItem.gradeLevel||'',gender:''}];state.rosterLoadedForClassId=classItem.id;
    renderSettings();showToast('続いて名簿を登録してください');
  }

  function downloadText(name,text){name=friendlyTerms(name);text=friendlyTerms(text);const type=/\.json$/i.test(name)?'application/json;charset=utf-8':'text/plain;charset=utf-8',blob=new Blob([text],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function downloadCsv(name,text){const blob=new Blob([text],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  async function runOnce(button,operation){if(!button||button.dataset.busy==='true')return;button.dataset.busy='true';button.disabled=true;button.setAttribute('aria-busy','true');try{return await operation();}catch(error){console.error(error);showToast('保存できませんでした。もう一度お試しください');return undefined;}finally{button.disabled=false;button.dataset.busy='false';button.removeAttribute('aria-busy');}}
  const SAVE_OPERATION_LABELS={saved:'保存済み',dirty:'変更あり',saving:'保存中…',failed:'保存失敗'};
  function saveOperationStatusHtml(id,state='saved'){const safeState=SAVE_OPERATION_LABELS[state]?state:'saved';return`<span class="operation-save-status" id="${esc(id)}" data-save-state="${safeState}" role="status" aria-live="polite">${SAVE_OPERATION_LABELS[safeState]}</span>`;}
  function setSaveOperationStatus(id,state){const target=document.getElementById(id),safeState=SAVE_OPERATION_LABELS[state]?state:'saved';if(!target)return;target.dataset.saveState=safeState;target.textContent=SAVE_OPERATION_LABELS[safeState];}

  function isDesktopDevice(){const ua=String(navigator.userAgent||'');return !/Android|iPhone|iPad|iPod|Mobile/i.test(ua)&&Number(navigator.maxTouchPoints||0)===0;}
  function pcPinlessEligible(){return Boolean(state.pcPinlessMode&&isDesktopDevice());}
  function unlockTeacher(secret=null){state.teacherUntil=Date.now()+AUTH_MS;if(secret)state.sessionSecret=secret;scheduleLock();}
  function teacherActive(){return Date.now()<state.teacherUntil;}
  function sensitiveDraftForm(form){return Boolean(form?.querySelector('input[type="password"],.pin-input,[id*="password" i],[id*="credential" i],[id*="recovery" i],[id*="secret" i]'));}
  function preserveLockedDialog(){const form=dialog.querySelector('form');if(!form||!state.drafts.forms.has(formDraftKey(form))||sensitiveDraftForm(form))return false;const nodes=[];while(dialog.firstChild)nodes.push(dialog.removeChild(dialog.firstChild));state.lockedDialogNodes=nodes;return nodes.length>0;}
  function restoreLockedDialog(){if(!state.lockedDialogNodes?.length)return false;dialog.innerHTML='';state.lockedDialogNodes.forEach(node=>dialog.appendChild(node));state.lockedDialogNodes=null;dialog.showModal();return true;}
  function lockTeacherSession(){const preserved=preserveLockedDialog(),recoverableCleaningDraft=Boolean(state.toolDraft?.cleaningTeacherEdit);state.sessionSecret=null;state.pendingSync=null;if(!preserved&&!recoverableCleaningDraft)clearUnsavedDrafts();closeDialog({keepContents:preserved});if(state.route.startsWith('teacher'))renderPupil();}
  function scheduleLock(){clearTimeout(state.lockTimer);const wait=Math.max(0,state.teacherUntil-Date.now());state.lockTimer=setTimeout(()=>{if(pcPinlessEligible()&&state.route.startsWith('teacher')){state.teacherUntil=Date.now()+AUTH_MS;scheduleLock();return;}lockTeacherSession();},wait);}
  function touchTeacher(){if(!state.route.startsWith('teacher')||!teacherActive())return;state.teacherUntil=Date.now()+AUTH_MS;scheduleLock();}
  document.addEventListener('pointerdown',touchTeacher,{passive:true});
  document.addEventListener('keydown',touchTeacher);

  async function requireTeacher(onSuccess){
    if(teacherActive()||pcPinlessEligible()){unlockTeacher();onSuccess();return;}
    if(!state.year.pinAuth){openPinMigration(onSuccess);return;}
    openPinAuthentication(onSuccess);
  }

  function openPinAuthentication(onSuccess){
    const waitSeconds=Math.max(0,Math.ceil((state.pinLockedUntil-Date.now())/1000));
    openDialog(`<h2>教師用画面を開く</h2><p class="muted">6桁の教師用PINを入力してください。</p><form id="pin-auth-form"><div class="field"><label for="auth-pin">教師用PIN</label><input class="input pin-input" id="auth-pin" aria-describedby="auth-error" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off" autofocus required></div><p class="error" id="auth-error">${waitSeconds?`入力を${waitSeconds}秒待ってください。`:''}</p><div class="button-row"><button type="button" class="button ghost" id="auth-annual">PINを忘れた場合</button></div><div class="dialog-actions"><button type="button" class="button" id="auth-cancel">キャンセル</button><button type="submit" class="button primary" id="pin-auth-submit" ${waitSeconds?'disabled':''}>認証</button></div></form>`);
    document.getElementById('auth-pin').addEventListener('input',event=>{if(event.target.hasAttribute('aria-invalid')){event.target.removeAttribute('aria-invalid');document.getElementById('auth-error').textContent='';}});
    document.getElementById('auth-cancel').addEventListener('click',requestDialogClose);
    document.getElementById('auth-annual').addEventListener('click',()=>openAnnualTeacherAuth(onSuccess));
    if(waitSeconds)setTimeout(()=>{if(document.getElementById('pin-auth-form')){closeDialog();openPinAuthentication(onSuccess);}},waitSeconds*1000);
    document.getElementById('pin-auth-form').addEventListener('submit',async event=>{
      event.preventDefault();
      const error=document.getElementById('auth-error');
      if(Date.now()<state.pinLockedUntil){error.textContent=`入力を${Math.ceil((state.pinLockedUntil-Date.now())/1000)}秒待ってください。`;return;}
      const pin=document.getElementById('auth-pin').value;
      if(!/^\d{6}$/.test(pin)){showFormFieldProblem(error,[document.getElementById('auth-pin')],'数字6桁で入力してください。');return;}
      if(!await verifySecret(pin,state.year.pinAuth)){
        state.pinFailures+=1;
        if(state.pinFailures>=PIN_MAX_FAILURES){state.pinFailures=0;state.pinLockedUntil=Date.now()+PIN_LOCK_MS;savePinAttempts();closeDialog();openPinAuthentication(onSuccess);return;}
        savePinAttempts();
        const field=document.getElementById('auth-pin');showFormFieldProblem(error,[field],`PINが違います。あと${PIN_MAX_FAILURES-state.pinFailures}回で30秒間ロックします。`);field.select();return;
      }
      state.pinFailures=0;state.pinLockedUntil=0;savePinAttempts();closeDialog();unlockTeacher();onSuccess();
    });
  }

  function openAnnualTeacherAuth(onSuccess){
    openDialog(`<h2>データ保護パスワードで認証</h2><p class="muted">教師画面PINを忘れた場合の認証です。認証後は教師画面PINを変更できます。</p>${state.year?.passwordHint?`<p class="panel small">ヒント：${esc(state.year.passwordHint)}</p>`:''}<form id="annual-auth-form"><div class="field"><label for="auth-password">データ保護パスワード</label><input class="input" id="auth-password" aria-describedby="auth-error" type="password" autocomplete="current-password" autofocus required></div><p class="error" id="auth-error"></p><div class="button-row"><button type="button" class="button ghost" id="auth-recovery">パスワードも忘れた場合</button></div><div class="dialog-actions"><button type="button" class="button" id="auth-cancel">キャンセル</button><button type="submit" class="button primary">認証</button></div></form>`);
    document.getElementById('auth-password').addEventListener('input',event=>{if(event.target.hasAttribute('aria-invalid')){event.target.removeAttribute('aria-invalid');document.getElementById('auth-error').textContent='';}});
    document.getElementById('auth-cancel').addEventListener('click',requestDialogClose);
    document.getElementById('auth-recovery').addEventListener('click',openPasswordRecovery);
    document.getElementById('annual-auth-form').addEventListener('submit',async event=>{
      event.preventDefault();const password=document.getElementById('auth-password').value;
      if(!await verifySecret(password,state.year.auth)){showFormFieldProblem('auth-error',[document.getElementById('auth-password')],'データ保護パスワードを確認して、もう一度入力してください。');return;}
      state.pinFailures=0;state.pinLockedUntil=0;savePinAttempts();closeDialog();unlockTeacher(password);onSuccess();
    });
  }

  function openPinMigration(onSuccess){
    openDialog(`<h2>教師画面PINを設定</h2><p class="muted">従来データを安全に引き継ぐため、データ保護パスワードで一度確認し、日常用の数字6桁を設定します。</p><form id="pin-migration-form"><div class="field"><label for="migration-password">現在のデータ保護パスワード</label><input class="input" id="migration-password" type="password" autocomplete="current-password" required autofocus></div><div class="form-grid section"><div class="field"><label for="migration-pin">新しい教師画面PIN</label><input class="input pin-input" id="migration-pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></div><div class="field"><label for="migration-pin2">PIN確認</label><input class="input pin-input" id="migration-pin2" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required></div></div><p class="error" id="pin-migration-error"></p><div class="dialog-actions"><button type="button" class="button" id="pin-migration-cancel">キャンセル</button><button type="submit" class="button primary">PINを設定して開く</button></div></form>`);
    document.getElementById('pin-migration-cancel').addEventListener('click',requestDialogClose);
    document.getElementById('pin-migration-form').addEventListener('submit',async event=>{
      event.preventDefault();const error=document.getElementById('pin-migration-error'),passwordField=document.getElementById('migration-password'),pinField=document.getElementById('migration-pin'),pin2Field=document.getElementById('migration-pin2'),password=passwordField.value,pin=pinField.value,pin2=pin2Field.value;
      if(!await verifySecret(password,state.year.auth)){showFormFieldProblem(error,[passwordField],'データ保護パスワードが違います。');return;}
      if(pin!==pin2){showFormFieldProblem(error,[pinField,pin2Field],'PINが一致しません。2つの欄を確認してください。');return;}
      if(!/^\d{6}$/.test(pin)){showFormFieldProblem(error,[pinField],'PINは数字6桁で設定してください。');return;}
      state.year=await ClassDB.put('years',{...state.year,pinAuth:await createVerifier(pin)});closeDialog();unlockTeacher(password);showToast('教師用PINを設定しました');onSuccess();
    });
  }

  function requestAnnualPassword(){
    if(state.sessionSecret)return Promise.resolve(true);
    return new Promise(resolve=>{
      let settled=false;const finish=value=>{if(settled)return;settled=true;dialog.removeEventListener('cancel',onDialogCancel);resolve(value);};const onDialogCancel=()=>finish(false);
      openDialog(`<h2>データ保護パスワードを入力</h2><p class="muted">暗号化・復号を行うときだけ必要です。年度が変わっても同じものを続けて使えます。</p>${state.year?.passwordHint?`<p class="panel small">ヒント：${esc(state.year.passwordHint)}</p>`:''}<form id="crypto-auth-form"><div class="field"><label for="crypto-password">データ保護パスワード</label><input class="input" id="crypto-password" type="password" autocomplete="current-password" autofocus required></div><p class="error" id="crypto-auth-error"></p><div class="dialog-actions"><button type="button" class="button" id="crypto-auth-cancel">キャンセル</button><button type="submit" class="button primary">続ける</button></div></form>`);
      dialog.addEventListener('cancel',onDialogCancel,{once:true});
      document.getElementById('crypto-auth-cancel').addEventListener('click',()=>{if(requestDialogClose())finish(false);});
      document.getElementById('crypto-auth-form').addEventListener('submit',async event=>{event.preventDefault();const field=document.getElementById('crypto-password'),password=field.value;if(!await verifySecret(password,state.year.auth)){showFormFieldProblem('crypto-auth-error',[field],'データ保護パスワードが違います。もう一度入力してください。');return;}state.sessionSecret=password;closeDialog();finish(true);});
    });
  }

  function openPasswordRecovery(){
    openDialog(`<h2>緊急復旧コードで開く</h2><p class="muted">この端末にデータが残っていれば、緊急復旧コードだけでデータ保護パスワードを再設定できます。新しい端末やデータ消失時は暗号化バックアップも選んでください。</p>${state.year?.passwordHint?`<p class="panel small">パスワードのヒント：${esc(state.year.passwordHint)}</p>`:''}<form id="password-recovery-form"><div class="field"><label for="recovery-backup-file">暗号化バックアップ（別端末・データ消失時のみ）</label><input class="input" id="recovery-backup-file" type="file" accept=".json,application/json"></div><div class="field section"><label for="recovery-code-input">緊急復旧コード</label><input class="input" id="recovery-code-input" autocomplete="off" required></div><div class="form-grid section"><div class="field"><label for="recovery-new-password">新しいデータ保護パスワード</label><input class="input" id="recovery-new-password" type="password" minlength="8" required></div><div class="field"><label for="recovery-new-password2">新しいパスワードの確認</label><input class="input" id="recovery-new-password2" type="password" minlength="8" required></div></div><p class="error" id="password-recovery-error"></p><div class="dialog-actions"><button type="button" class="button" id="password-recovery-cancel">キャンセル</button><button type="submit" class="button primary">復旧してパスワードを変更</button></div></form>`);
    document.getElementById('password-recovery-cancel').addEventListener('click',requestDialogClose);document.getElementById('password-recovery-form').addEventListener('submit',recoverPasswordFromBackup);
  }

  async function recoverPasswordFromBackup(event){
    event.preventDefault();
    const error=document.getElementById('password-recovery-error'),fileField=document.getElementById('recovery-backup-file'),codeField=document.getElementById('recovery-code-input'),passwordField=document.getElementById('recovery-new-password'),password2Field=document.getElementById('recovery-new-password2'),file=fileField.files[0],code=codeField.value.trim().toUpperCase(),password=passwordField.value,password2=password2Field.value;
    if(password!==password2){showFormFieldProblem(error,[passwordField,password2Field],'新しいパスワードが一致しません。2つの欄を確認してください。');return;}
    if(password.length<8){showFormFieldProblem(error,[passwordField],'新しいパスワードは8文字以上にしてください。');return;}
    error.textContent='復旧処理中です…';
    try{
      if(!file&&state.year){if(!await verifySecret(code,state.year.recoveryAuth))throw new Error('緊急復旧コードが一致しません');state.year=await ClassDB.put('years',{...state.year,auth:await createVerifier(password),recoverySecretProtected:await protectText(code,password)});unlockTeacher(password);closeDialog();showToast('緊急復旧コードでデータ保護パスワードを再設定しました');renderHome();return;}
      if(!file)throw new Error('この端末に年度データがないため、暗号化バックアップを選んでください');
      const envelope=validateEncryptedEnvelope(JSON.parse(await readImportText(file,'暗号化バックアップ'))),payload=validateSyncPayload(await decryptEnvelope(envelope,code,'recovery'));
      const payloadYear=payload.data.years.find(item=>item.id===payload.yearId);
      if(payloadYear.recoveryAuth&&!await verifySecret(code,payloadYear.recoveryAuth))throw new Error('復旧コードが一致しません');
      const timestamp=ClassDB.now(),deviceId=ClassDB.deviceId(),updatedYear={...payloadYear,auth:await createVerifier(password),recoverySecretProtected:await protectText(code,password),updatedAt:timestamp,deviceId};
      const classes=payload.data.classes.filter(item=>item.yearId===updatedYear.id).sort((a,b)=>(b.isOwn-a.isOwn)||(a.order-b.order));
      if(!classes.length)throw new Error('復旧できるクラスがありません');
      const selectedClassId=classes[0].id,meta=payload.data.meta.filter(item=>!['activeYearId','selectedClassId','lastMode','preSyncSnapshots'].includes(item.key));
      meta.push({key:'activeYearId',value:updatedYear.id,updatedAt:timestamp,deviceId},{key:'selectedClassId',value:selectedClassId,updatedAt:timestamp,deviceId});
      const replacement={...payload.data,years:payload.data.years.map(item=>item.id===updatedYear.id?updatedYear:item),meta};
      openDialog(`<h2>${esc(payload.yearLabel)}を復旧しますか</h2><p>クラス ${classes.length}件、児童 ${payload.data.students.length}人、記録 ${payload.data.records.length}件を確認しました。</p><p class="notice"><strong>この端末に現在ある新形式データを、選んだバックアップの内容へ置き換えます。</strong><br>以前のツール用データは削除しません。</p><div class="dialog-actions"><button type="button" class="button" id="recovery-replace-cancel">キャンセル</button><button type="button" class="button primary" id="recovery-replace-confirm">確認して復旧</button></div>`);
      document.getElementById('recovery-replace-cancel').addEventListener('click',requestDialogClose);
document.getElementById('recovery-replace-confirm').addEventListener('click',event=>runOnce(event.currentTarget,async()=>{try{await ClassDB.replaceAllRaw(replacement);await reloadStateFromDb();unlockTeacher(password);closeDialog();showToast('バックアップを復旧し、新しいデータ保護パスワードを設定しました');renderHome();}catch(problem){openDialog(`<h2>復旧を完了できませんでした</h2><p>${esc(problem.message||'端末への保存に失敗しました')}</p><p class="muted">元のデータは変更されていません。空き容量を確認して、もう一度お試しください。</p><div class="dialog-actions"><button type="button" class="button primary" id="recovery-error-close">OK</button></div>`);document.getElementById('recovery-error-close').addEventListener('click',requestDialogClose);}}));
    }catch(problem){const message=problem.message||'復旧できませんでした';if(/コード/.test(message))showFormFieldProblem(error,[codeField],message);else if(/バックアップ|ファイル|クラス|形式/.test(message))showFormFieldProblem(error,file?[fileField,codeField]:[fileField],message);else error.textContent=message;}
  }

  async function setOnboardingStep(step){state.onboardingStep=step;await ClassDB.setMeta('onboardingStep',step);}
  function onboardingTarget(){if(state.onboardingStep===2)return state.classSettingsView==='roster'?['[data-roster-row="0"] [data-field="name"]','氏名の入力欄']:["#home-open-roster",'「児童を登録する」'];if(state.onboardingStep===3){if(isDesktopDevice())return state.classSettingsView==='roster'?['#roster-transfer-ipad','「iPad用の受け渡しコードを作る」']:['[data-common-settings]','「設定」'];return state.classSettingsView==='roster'?['#roster-open-pupil','「児童用画面を確認」']:['#pupil-mode','「児童用の提出画面」'];}if(state.onboardingStep===4)return state.route==='teacher-home'?['#pupil-mode','「児童用の提出画面」']:['[data-common-home]','左上のタイトル または 右上のホーム'];return null;}
  function onboardingBannerHtml(){if(!state.onboardingStep)return'';const step3=isDesktopDevice()?['3 / 3','iPadへ初期設定を渡します','名簿を受け渡しコードにして、iPadでコピーできる場所へ貼り付けます。']:['3 / 3','児童用画面を確認します','児童が提出を入力する画面を開いて確認します。'],data={2:['2 / 3','児童を登録します','氏名を入力して、右側の「この児童を登録」を押します。'],3:step3,4:['3 / 3','児童用画面を確認します','児童が提出を入力する画面を開いて確認します。']}[state.onboardingStep],target=onboardingTarget();if(!data)return'';return`<section class="onboarding-banner"><span>はじめの準備 ${data[0]}</span><div><strong>${data[1]}</strong><p>${data[2]}</p></div><div class="button-row"><button type="button" class="button primary" data-onboarding-highlight>${esc(target?.[1]||'押す場所')}を強調</button><button type="button" class="button" data-onboarding-stop>案内を終了</button></div></section>`;}
  function highlightOnboardingTarget(){const target=onboardingTarget(),elements=target?[...document.querySelectorAll(target[0])]:[];if(!elements.length){showToast('この画面には次の操作がありません。教師用ホームまたは名簿画面を開いてください。');return;}document.querySelectorAll('.onboarding-target,.onboarding-target-choice').forEach(node=>node.classList.remove('onboarding-target','onboarding-target-choice'));elements.forEach(element=>{element.classList.add('onboarding-target');if(elements.length>1)element.classList.add('onboarding-target-choice');});elements[0].scrollIntoView({behavior:'smooth',block:'center'});elements[0].focus?.({preventScroll:true});}
  async function restartOnboarding(){const classItem=selectedClass();if(!classItem){renderSetup();return;}const roster=await rosterForClass(classItem.id);await setOnboardingStep(roster.length?3:2);renderHome();}
  function wireOnboardingStop(){document.querySelector('[data-onboarding-stop]')?.addEventListener('click',async()=>{await setOnboardingStep(0);document.querySelector('.onboarding-banner')?.remove();showToast('初回案内を終了しました');});document.querySelector('[data-onboarding-highlight]')?.addEventListener('click',highlightOnboardingTarget);}
