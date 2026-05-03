document.addEventListener('DOMContentLoaded', () => {
  // ===== STATE =====
  const today = () => new Date().toISOString().slice(0,10);
  const MEALS = ['desayuno','media','comida','merienda','cena'];
  const MEAL_NAMES = {desayuno:'Desayuno',media:'Media mañana',comida:'Comida',merienda:'Merienda',cena:'Cena'};

  let state = JSON.parse(localStorage.getItem('nutritrack') || 'null') || {
    profile: {sex:'hombre',peso:67,altura:173,edad:17,factor:1.55,platoD:26,platoH:3,pesoObj:65},
    goals: {kcal:2131,prot:134,carb:213,fat:54},
    foods: {}, // keyed by date -> array
    favorites: [],
    weights: [], // {date,value}
    water: {}, // keyed by date -> count
    streak: 1
  };
  let currentMeal = 'desayuno';

  const save = () => localStorage.setItem('nutritrack', JSON.stringify(state));
  const todayFoods = () => (state.foods[today()] || []);
  const todayWater = () => (state.water[today()] || 0);

  // ===== HARRIS-BENEDICT =====
  function calcGoals() {
    const p = state.profile;
    let tmb;
    if (p.sex === 'hombre') tmb = 88.362 + (13.397*p.peso) + (4.799*p.altura) - (5.677*p.edad);
    else tmb = 447.593 + (9.247*p.peso) + (3.098*p.altura) - (4.330*p.edad);
    const tdee = tmb * p.factor;
    const kcal = Math.round(tdee * 0.80);
    const prot = Math.round(2 * p.peso);
    const fat = Math.round(0.8 * p.peso);
    const carbKcal = kcal - (prot*4) - (fat*9);
    const carb = Math.round(Math.max(0, carbKcal/4));
    state.goals = {kcal, prot, carb, fat};
    save();
    return state.goals;
  }

  // ===== NAVIGATION =====
  const navItems = document.querySelectorAll('.nav-item:not(.fab)');
  const screens = document.querySelectorAll('.screen');
  navItems.forEach(btn => {
    btn.addEventListener('click', () => {
      const t = btn.dataset.target; if (!t) return;
      navItems.forEach(n => n.classList.remove('active'));
      btn.classList.add('active');
      screens.forEach(s => { s.classList.toggle('active', s.id === t); });
      if (t === 'screen-historial') renderHistory();
      if (t === 'screen-favoritos') renderFavorites();
    });
  });

  // ===== FAB + MODAL =====
  const modal = document.getElementById('modal-registro');
  const formManual = document.getElementById('form-manual');
  document.getElementById('btn-fab').addEventListener('click', () => {
    modal.classList.add('open');
    formManual.style.display = 'none';
  });
  document.getElementById('close-modal').addEventListener('click', () => modal.classList.remove('open'));
  document.getElementById('reg-manual').addEventListener('click', () => { formManual.style.display = 'block'; });
  document.getElementById('reg-favorito').addEventListener('click', () => {
    modal.classList.remove('open');
    document.querySelector('.nav-item[data-target="screen-favoritos"]').click();
  });
  ['reg-texto','reg-barcode'].forEach(id => {
    document.getElementById(id).addEventListener('click', () => {
      formManual.style.display = 'block';
    });
  });

  // ===== MEAL TABS =====
  document.querySelectorAll('.meal-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.meal-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentMeal = tab.dataset.meal;
    });
  });

  // ===== ADD FOOD =====
  document.getElementById('btn-add-food').addEventListener('click', () => {
    const name = document.getElementById('food-name').value.trim();
    const kcal = parseFloat(document.getElementById('food-kcal').value) || 0;
    const prot = parseFloat(document.getElementById('food-prot').value) || 0;
    const carb = parseFloat(document.getElementById('food-carb').value) || 0;
    const fat = parseFloat(document.getElementById('food-fat').value) || 0;
    if (!name) return;
    const food = {name, kcal, prot, carb, fat, meal: currentMeal, id: Date.now()};
    if (!state.foods[today()]) state.foods[today()] = [];
    state.foods[today()].push(food);
    if (document.getElementById('food-fav-check').checked) {
      state.favorites.push({name, kcal, prot, carb, fat, id: Date.now()});
    }
    save();
    ['food-name','food-kcal','food-prot','food-carb','food-fat'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('food-fav-check').checked = false;
    modal.classList.remove('open');
    formManual.style.display = 'none';
    updateDashboard();
  });

  // ===== HYDRATION =====
  document.getElementById('btn-water-plus').addEventListener('click', () => {
    state.water[today()] = todayWater() + 1;
    save(); updateDashboard();
  });
  document.getElementById('btn-water-minus').addEventListener('click', () => {
    state.water[today()] = Math.max(0, todayWater() - 1);
    save(); updateDashboard();
  });

  // ===== DASHBOARD UPDATE =====
  function updateDashboard() {
    const foods = todayFoods();
    const g = state.goals;
    let tKcal=0,tP=0,tC=0,tF=0;
    foods.forEach(f => { tKcal+=f.kcal; tP+=f.prot; tC+=f.carb; tF+=f.fat; });
    const rKcal = Math.max(0, g.kcal - tKcal);
    document.getElementById('cal-remaining').textContent = rKcal.toLocaleString('es-ES');
    document.getElementById('cal-consumed').textContent = tKcal.toLocaleString('es-ES');
    document.getElementById('cal-target').textContent = g.kcal.toLocaleString('es-ES');

    // Macro bars
    const pPct = Math.min(100, (tP/g.prot)*100);
    const cPct = Math.min(100, (tC/g.carb)*100);
    const fPct = Math.min(100, (tF/g.fat)*100);
    document.getElementById('prot-bar').style.width = pPct+'%';
    document.getElementById('carb-bar').style.width = cPct+'%';
    document.getElementById('fat-bar').style.width = fPct+'%';
    document.getElementById('prot-eaten').textContent = Math.round(tP)+'g';
    document.getElementById('carb-eaten').textContent = Math.round(tC)+'g';
    document.getElementById('fat-eaten').textContent = Math.round(tF)+'g';
    document.getElementById('prot-goal').textContent = g.prot+'g';
    document.getElementById('carb-goal').textContent = g.carb+'g';
    document.getElementById('fat-goal').textContent = g.fat+'g';

    // Rings
    const r1 = document.getElementById('ring-prot'), circ1 = 264;
    const r2 = document.getElementById('ring-carb'), circ2 = 226;
    const r3 = document.getElementById('ring-fat'), circ3 = 188;
    r1.setAttribute('stroke-dashoffset', circ1 - (circ1 * Math.min(1,tP/g.prot)));
    r2.setAttribute('stroke-dashoffset', circ2 - (circ2 * Math.min(1,tC/g.carb)));
    r3.setAttribute('stroke-dashoffset', circ3 - (circ3 * Math.min(1,tF/g.fat)));

    // Hydration
    const wCount = todayWater();
    const waterMl = Math.round(state.profile.peso * 35);
    const glassMl = 250;
    document.getElementById('water-count').textContent = wCount;
    document.getElementById('hydration-ml').textContent = `${wCount*glassMl} / ${waterMl.toLocaleString('es-ES')} ml`;

    // Food list
    const list = document.getElementById('food-list');
    if (foods.length === 0) {
      list.innerHTML = '<div class="empty-state"><ion-icon name="fast-food-outline"></ion-icon><p>Aún no has registrado ningún alimento</p><span>Pulsa + para añadir tu primera comida</span></div>';
    } else {
      list.innerHTML = foods.map(f => `
        <div class="food-card">
          <div class="fc-left">
            <h4>${f.name}</h4>
            <div class="fc-macros">
              <span><span class="fc-dot p"></span>${Math.round(f.prot)}g P</span>
              <span><span class="fc-dot c"></span>${Math.round(f.carb)}g C</span>
              <span><span class="fc-dot f"></span>${Math.round(f.fat)}g G</span>
            </div>
          </div>
          <div class="fc-right">
            <span class="fc-kcal">${Math.round(f.kcal)}</span>
            <span class="fc-meal">${MEAL_NAMES[f.meal]||f.meal}</span>
          </div>
          <button class="fc-del" data-id="${f.id}"><ion-icon name="trash-outline"></ion-icon></button>
        </div>`).join('');
      list.querySelectorAll('.fc-del').forEach(btn => {
        btn.addEventListener('click', () => {
          state.foods[today()] = todayFoods().filter(f => f.id != btn.dataset.id);
          save(); updateDashboard();
        });
      });
    }
  }

  // ===== HISTORY =====
  function renderHistory() {
    renderWeeklyChart();
    renderWeightSection();
  }

  function renderWeeklyChart() {
    const chart = document.getElementById('weekly-chart');
    chart.innerHTML = '';
    const days = [];
    for (let i=6; i>=0; i--) {
      const d = new Date(); d.setDate(d.getDate()-i);
      days.push(d.toISOString().slice(0,10));
    }
    let totalCal=0, totalP=0, totalC=0, totalF=0, maxCal=1;
    const dayData = days.map(date => {
      const foods = state.foods[date] || [];
      let dk=0,dp=0,dc=0,df=0;
      foods.forEach(f=>{dk+=f.kcal;dp+=f.prot;dc+=f.carb;df+=f.fat;});
      totalCal+=dk; totalP+=dp; totalC+=dc; totalF+=df;
      if(dk>maxCal) maxCal=dk;
      return {kcal:dk,prot:dp,carb:dc,fat:df};
    });
    document.getElementById('week-total-cal').textContent = totalCal.toLocaleString('es-ES');
    document.getElementById('week-avg-cal').textContent = Math.round(totalCal/7).toLocaleString('es-ES');
    document.getElementById('week-prot').textContent = Math.round(totalP)+'g';
    document.getElementById('week-carb').textContent = Math.round(totalC)+'g';
    document.getElementById('week-fat').textContent = Math.round(totalF)+'g';

    const scale = maxCal > 0 ? 120/maxCal : 1;
    dayData.forEach(d => {
      const col = document.createElement('div');
      col.className = 'chart-col';
      const sP = document.createElement('div'); sP.className='chart-segment chart-s-prot'; sP.style.height=Math.max(2,d.prot*scale*0.3)+'px';
      const sC = document.createElement('div'); sC.className='chart-segment chart-s-carb'; sC.style.height=Math.max(2,d.carb*scale*0.3)+'px';
      const sF = document.createElement('div'); sF.className='chart-segment chart-s-fat'; sF.style.height=Math.max(2,d.fat*scale*0.3)+'px';
      col.appendChild(sF); col.appendChild(sC); col.appendChild(sP);
      chart.appendChild(col);
    });
  }

  // ===== WEIGHT TRACKING =====
  document.querySelectorAll('.htab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.htab').forEach(t=>t.classList.remove('active'));
      tab.classList.add('active');
      document.querySelectorAll('.htab-content').forEach(c=>c.classList.remove('active'));
      document.getElementById('htab-'+tab.dataset.htab).classList.add('active');
      if(tab.dataset.htab==='peso') renderWeightSection();
    });
  });

  document.getElementById('btn-log-weight').addEventListener('click', () => {
    const v = parseFloat(document.getElementById('input-weight').value);
    if(!v || v<20 || v>400) return;
    const existing = state.weights.findIndex(w=>w.date===today());
    if(existing>=0) state.weights[existing].value = v;
    else state.weights.push({date:today(), value:v});
    state.weights.sort((a,b)=>a.date.localeCompare(b.date));
    save();
    document.getElementById('input-weight').value='';
    renderWeightSection();
  });

  function renderWeightSection() {
    const ws = state.weights;
    const target = state.profile.pesoObj;
    const current = ws.length > 0 ? ws[ws.length-1].value : state.profile.peso;

    document.getElementById('weight-target-display').textContent = target+' kg';
    document.getElementById('weight-current-display').textContent = current+' kg';

    // Progress
    const startW = ws.length > 1 ? ws[0].value : state.profile.peso;
    const totalToLose = Math.abs(startW - target);
    const lost = Math.abs(startW - current);
    const pct = totalToLose > 0 ? Math.min(100, Math.round((lost/totalToLose)*100)) : 0;
    document.getElementById('weight-pct').textContent = pct+'%';
    document.getElementById('weight-bar').style.width = pct+'%';
    const diff = Math.abs(current-target).toFixed(1);
    document.getElementById('weight-hint').textContent = current > target
      ? `Te faltan ${diff} kg para tu objetivo`
      : current < target ? `Estás ${diff} kg por debajo de tu objetivo` : '¡Has alcanzado tu objetivo! 🎉';

    // Chart
    drawWeightChart();

    // History list
    const listEl = document.getElementById('weight-history-list');
    if(ws.length===0) {
      listEl.innerHTML='<div class="empty-state"><p>Sin registros de peso</p><span>Registra tu peso para ver el progreso</span></div>';
      return;
    }
    const recent = ws.slice(-10).reverse();
    listEl.innerHTML = recent.map((w,i) => {
      const prev = i < recent.length-1 ? recent[i+1].value : w.value;
      const d = w.value - prev;
      const cls = d<0?'down':d>0?'up':'same';
      const sign = d>0?'+':'';
      const dateStr = new Date(w.date).toLocaleDateString('es-ES',{day:'numeric',month:'short'});
      return `<div class="wh-entry"><span class="whe-date">${dateStr}</span><span class="whe-val">${w.value} kg</span><span class="whe-diff ${cls}">${sign}${d.toFixed(1)} kg</span></div>`;
    }).join('');
  }

  function drawWeightChart() {
    const canvas = document.getElementById('weight-canvas');
    if(!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0,0,W,H);

    const ws = state.weights.slice(-14); // last 14 entries
    if(ws.length < 2) {
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.font = '13px Inter';
      ctx.textAlign = 'center';
      ctx.fillText('Necesitas al menos 2 registros', W/2, H/2);
      return;
    }
    const vals = ws.map(w=>w.value);
    const min = Math.min(...vals) - 1;
    const max = Math.max(...vals) + 1;
    const range = max - min || 1;
    const padL=36, padR=10, padT=10, padB=24;
    const cW = W-padL-padR, cH = H-padT-padB;

    // Grid
    ctx.strokeStyle='rgba(255,255,255,0.06)'; ctx.lineWidth=1;
    for(let i=0;i<4;i++){
      const y=padT+cH*(i/3);
      ctx.beginPath();ctx.moveTo(padL,y);ctx.lineTo(W-padR,y);ctx.stroke();
      ctx.fillStyle='rgba(255,255,255,0.25)';ctx.font='10px Inter';ctx.textAlign='right';
      ctx.fillText((max-range*(i/3)).toFixed(1),padL-4,y+4);
    }

    // Target line
    const targetY = padT + cH * (1 - (state.profile.pesoObj - min)/range);
    ctx.strokeStyle='rgba(200,245,90,0.3)';ctx.setLineDash([4,4]);
    ctx.beginPath();ctx.moveTo(padL,targetY);ctx.lineTo(W-padR,targetY);ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle='rgba(200,245,90,0.5)';ctx.font='9px Inter';ctx.textAlign='left';
    ctx.fillText('Obj',padL+2,targetY-4);

    // Line
    const pts = vals.map((v,i)=>{
      const x = padL + (i/(vals.length-1))*cW;
      const y = padT + cH*(1-(v-min)/range);
      return {x,y};
    });
    ctx.strokeStyle='#C8F55A';ctx.lineWidth=2.5;ctx.lineJoin='round';
    ctx.beginPath();
    pts.forEach((p,i)=>i===0?ctx.moveTo(p.x,p.y):ctx.lineTo(p.x,p.y));
    ctx.stroke();

    // Gradient fill
    const grad = ctx.createLinearGradient(0,padT,0,H-padB);
    grad.addColorStop(0,'rgba(200,245,90,0.25)');
    grad.addColorStop(1,'rgba(200,245,90,0)');
    ctx.fillStyle=grad;
    ctx.beginPath();
    ctx.moveTo(pts[0].x,H-padB);
    pts.forEach(p=>ctx.lineTo(p.x,p.y));
    ctx.lineTo(pts[pts.length-1].x,H-padB);
    ctx.closePath();ctx.fill();

    // Dots
    pts.forEach(p=>{
      ctx.fillStyle='#0A1A0A';ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#C8F55A';ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fill();
    });

    // Date labels
    ctx.fillStyle='rgba(255,255,255,0.25)';ctx.font='9px Inter';ctx.textAlign='center';
    ws.forEach((w,i)=>{
      if(i%Math.ceil(ws.length/5)===0 || i===ws.length-1){
        const x=padL+(i/(ws.length-1))*cW;
        ctx.fillText(new Date(w.date).toLocaleDateString('es-ES',{day:'numeric',month:'short'}),x,H-4);
      }
    });
  }

  // ===== PROFILE =====
  document.querySelectorAll('.sex-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      document.querySelectorAll('.sex-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      state.profile.sex=btn.dataset.sex; save();
    });
  });
  document.querySelectorAll('.act-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      document.querySelectorAll('.act-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      state.profile.factor=parseFloat(btn.dataset.factor); save();
    });
  });

  document.getElementById('btn-recalculate').addEventListener('click',()=>{
    state.profile.peso = parseFloat(document.getElementById('pf-peso').value)||67;
    state.profile.altura = parseFloat(document.getElementById('pf-altura').value)||173;
    state.profile.edad = parseFloat(document.getElementById('pf-edad').value)||17;
    state.profile.platoD = parseFloat(document.getElementById('pf-plato-d').value)||26;
    state.profile.platoH = parseFloat(document.getElementById('pf-plato-h').value)||3;
    state.profile.pesoObj = parseFloat(document.getElementById('pf-peso-obj').value)||65;
    const g = calcGoals();
    document.getElementById('goal-kcal').textContent = g.kcal.toLocaleString('es-ES');
    document.getElementById('goal-prot').textContent = g.prot+'g';
    document.getElementById('goal-carb').textContent = g.carb+'g';
    document.getElementById('goal-fat').textContent = g.fat+'g';
    updateDashboard();
    // Flash animation
    document.querySelector('.goals-card').style.animation='none';
    setTimeout(()=>document.querySelector('.goals-card').style.animation='fadeUp .4s ease',10);
  });

  // ===== FAVORITES =====
  function renderFavorites() {
    const el = document.getElementById('fav-list');
    if(state.favorites.length===0){
      el.innerHTML='<div class="empty-state"><ion-icon name="star-outline"></ion-icon><p>No tienes favoritos guardados</p><span>Marca alimentos como favoritos al registrarlos</span></div>';
      return;
    }
    el.innerHTML = state.favorites.map(f=>`
      <div class="fav-card">
        <div class="fav-info">
          <h4>${f.name}</h4>
          <div class="fav-macros">${f.kcal} kcal · P:${f.prot}g · C:${f.carb}g · G:${f.fat}g</div>
        </div>
        <div class="fav-actions">
          <button class="fav-btn add" data-id="${f.id}"><ion-icon name="add"></ion-icon></button>
          <button class="fav-btn del" data-id="${f.id}"><ion-icon name="trash"></ion-icon></button>
        </div>
      </div>`).join('');
    el.querySelectorAll('.fav-btn.add').forEach(btn=>{
      btn.addEventListener('click',()=>{
        const fav = state.favorites.find(f=>f.id==btn.dataset.id);
        if(!fav)return;
        if(!state.foods[today()]) state.foods[today()]=[];
        state.foods[today()].push({...fav,meal:currentMeal,id:Date.now()});
        save(); updateDashboard();
        btn.textContent='✓'; setTimeout(()=>btn.innerHTML='<ion-icon name="add"></ion-icon>',1000);
      });
    });
    el.querySelectorAll('.fav-btn.del').forEach(btn=>{
      btn.addEventListener('click',()=>{
        state.favorites = state.favorites.filter(f=>f.id!=btn.dataset.id);
        save(); renderFavorites();
      });
    });
  }

  // ===== INIT =====
  function init() {
    // Apply saved profile to inputs
    const p = state.profile;
    document.getElementById('pf-peso').value = p.peso;
    document.getElementById('pf-altura').value = p.altura;
    document.getElementById('pf-edad').value = p.edad;
    document.getElementById('pf-plato-d').value = p.platoD;
    document.getElementById('pf-plato-h').value = p.platoH;
    document.getElementById('pf-peso-obj').value = p.pesoObj;
    // Set sex
    document.querySelectorAll('.sex-btn').forEach(b=>{b.classList.toggle('active',b.dataset.sex===p.sex);});
    // Set activity
    document.querySelectorAll('.act-btn').forEach(b=>{b.classList.toggle('active',parseFloat(b.dataset.factor)===p.factor);});
    // Update goals display
    const g = state.goals;
    document.getElementById('goal-kcal').textContent = g.kcal.toLocaleString('es-ES');
    document.getElementById('goal-prot').textContent = g.prot+'g';
    document.getElementById('goal-carb').textContent = g.carb+'g';
    document.getElementById('goal-fat').textContent = g.fat+'g';

    updateDashboard();
  }

  init();
});
