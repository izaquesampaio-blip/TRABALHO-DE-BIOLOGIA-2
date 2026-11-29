// --- CONFIGURAÇÕES E PROTEÇÃO ---
const autor = "IZAQUE";
const senhaCorreta = "16072010Z";
let bloqueadoPorSeguranca = false;

document.addEventListener('contextmenu', e => e.preventDefault());
document.onkeydown = function(e) {
  if (e.keyCode === 123 || (e.ctrlKey && e.shiftKey && (e.keyCode === 73 || e.keyCode === 74)) || (e.ctrlKey && e.keyCode === 85)) {
    const p = prompt("ACESSO RESTRITO (" + autor + "). SENHA:");
    if (p !== senhaCorreta) { bloqueadoPorSeguranca = true; return false; }
  }
};

// --- VARIÁVEIS ---
let jogador, zumbis = [], tiros = [], moedas = 0, vidas = 100;
let nivelArma = "PISTOLA", danoArma = 1, modo = "MENU";
let munição = 60, round = 1, zumbisRestantes = 8, recorde = 0;
let flashDano = 0, tremor = 0, obstaculos = [], sangueNoChao = [], drops = [];
let timerCena = 0, textoFlashback = "";

function setup() {
  createCanvas(windowWidth, windowHeight);
  jogador = createVector(width / 2, height / 2);
  noCursor();
  gerarMapa();
  recorde = getItem('highScore') || 1;
}

function windowResized() { resizeCanvas(windowWidth, windowHeight); }

function draw() {
  if (bloqueadoPorSeguranca) {
    background(0); fill(255, 0, 0); textAlign(CENTER); textSize(30);
    text("CÓDIGO PROTEGIDO", width/2, height/2); return;
  }

  if (modo === "MENU") { desenharMenu(); }
  else if (modo === "FLASHBACK") { desenharFlashback(); }
  else if (vidas <= 0) { if (round > recorde) { recorde = round; storeItem('highScore', recorde); } exibirGameOver(); }
  else {
    if (modo === "JOGO") {
      if (nivelArma === "METRALHADORA" && mouseIsPressed && frameCount % 6 === 0) atirar();
      executarJogo();
    } else if (modo === "LOJA") { mostrarLoja(); }
  }
  desenharMira();
}

// --- CENA DE FLASHBACK ---
function desenharFlashback() {
  background(0);
  let tempo = millis() - timerCena;
  textAlign(CENTER); fill(255); textSize(24);

  if (tempo < 3000) { textoFlashback = "DATA: 13 DE ABRIL - LABORATÓRIO IZAQUE CORP"; }
  else if (tempo < 7000) { textoFlashback = "O EXPERIMENTO 'OLHAR VERMELHO' SAIU DO CONTROLE..."; fill(255, 0, 0); }
  else if (tempo < 11000) {
    textoFlashback = "A FUMAÇA TÓXICA INFECTOU TODOS OS NÍVEIS.";
    for(let i=0; i<5; i++) { fill(150, 0, 0, 30); ellipse(random(width), random(height), 300); }
  }
  else if (tempo < 14000) {
    textoFlashback = "NÃO HÁ MAIS VOLTA. SOBREVIVA.";
    fill(255, 0, 0); ellipse(width/2-30, height/2, 10); ellipse(width/2+30, height/2, 10);
  }
  else { modo = "JOGO"; }

  text(textoFlashback, width/2, height/2);
  fill(100); textSize(14); text("PRESSIONE [ ESPAÇO ] PARA PULAR", width/2, height - 50);
  if (keyIsPressed && keyCode === 32) modo = "JOGO";
}

// --- LÓGICA PRINCIPAL ---
function executarJogo() {
  background(15, 18, 12);
  push();
  translate(width / 2 - jogador.x, height / 2 - jogador.y);
  if (tremor > 0) { translate(random(-tremor, tremor), random(-tremor, tremor)); tremor *= 0.85; }

  for (let s of sangueNoChao) { fill(100, 0, 0, s.a); noStroke(); ellipse(s.x, s.y, s.tam); }
  for (let o of obstaculos) { fill(30); stroke(0); rect(o.x, o.y, o.w, o.h, 5); }

  // Drops
  for (let i = drops.length - 1; i >= 0; i--) {
    let d = drops[i]; fill(d.tipo === "VIDA" ? "red" : "yellow"); rect(d.x, d.y, 18, 18);
    if (dist(jogador.x, jogador.y, d.x, d.y) < 40) {
      if (d.tipo === "VIDA") vidas = min(100, vidas + 35); else munição += 50;
      drops.splice(i, 1);
    }
  }

  // Movimento Jogador
  let speed = (keyIsDown(SHIFT)) ? 6 : 4;
  let vx = 0, vy = 0;
  if (keyIsDown(65)) vx = -speed; if (keyIsDown(68)) vx = speed;
  if (keyIsDown(87)) vy = -speed; if (keyIsDown(83)) vy = speed;
  if (podeMover(jogador.x + vx, jogador.y)) jogador.x += vx;
  if (podeMover(jogador.x, jogador.y + vy)) jogador.y += vy;
  desenharJogador();

  // Zumbis e Boss
  if (zumbis.length < (3 + round) && zumbisRestantes > 0 && frameCount % 60 == 0) {
    let eBoss = (round % 5 === 0 && !zumbis.some(z => z.boss));
    spawnZumbi(eBoss);
  }
  if (zumbisRestantes <= 0 && zumbis.length === 0) passarRound();

  for (let i = zumbis.length - 1; i >= 0; i--) {
    let z = zumbis[i];
    let ang = atan2(jogador.y - z.y, jogador.x - z.x);
    z.x += cos(ang) * z.vel; z.y += sin(ang) * z.vel;
    if (dist(jogador.x, jogador.y, z.x, z.y) < z.tam/2 + 15) { vidas -= z.boss ? 1.5 : 0.5; flashDano = 80; }
    desenharZumbi(z);
    for (let j = tiros.length - 1; j >= 0; j--) {
      if (dist(tiros[j].x, tiros[j].y, z.x, z.y) < z.tam/1.5) {
        z.vida -= danoArma; z.hit = 5;
        if (z.vida <= 0) {
          if (random(100) < 20 || z.boss) drops.push({x: z.x, y: z.y, tipo: random(["VIDA", "MUNI"])});
          moedas += z.boss ? 500 : 30;
          zumbis.splice(i, 1); if(!z.boss) zumbisRestantes--;
          sangueNoChao.push({x: z.x, y: z.y, tam: z.tam, a: 150}); break;
        }
        tiros.splice(j, 1);
      }
    }
  }

  // Tiros
  for (let i = tiros.length - 1; i >= 0; i--) {
    let t = tiros[i]; t.x += t.vx; t.y += t.vy;
    stroke(255, 255, 100, 150); strokeWeight(3); line(t.x, t.y, t.x - t.vx*0.5, t.y - t.vy*0.5);
    if (!podeMover(t.x, t.y) || dist(t.origemX, t.origemY, t.x, t.y) > 1000) tiros.splice(i, 1);
  }
  pop();

  desenharHUD(); desenharRadar();
  if (flashDano > 0) { fill(255, 0, 0, flashDano); rect(0, 0, width, height); flashDano -= 8; }
}

// --- FUNÇÕES DE DESENHO ---
function desenharZumbi(z) {
  push(); translate(z.x, z.y); rotate(atan2(jogador.y - z.y, jogador.x - z.x));
  translate(random(-1,1), random(-1,1));
  fill(z.hit > 0 ? 255 : (z.boss ? "#4a0000" : "#2d3a26"));
  stroke(0); ellipse(0, 0, z.tam, z.tam);
  fill(0); ellipse(z.tam/4, 0, 8, 10);
  fill(255, 0, 0); noStroke(); ellipse(z.tam/3, -7, 6, 6); ellipse(z.tam/3, 7, 6, 6);
  pop();
}

function desenharJogador() {
  push(); translate(jogador.x, jogador.y); rotate(atan2(mouseY - height/2, mouseX - width/2));
  fill("#3366ff"); stroke(0); ellipse(0, 0, 40, 40); fill(20); rect(15, -5, 30, 12); pop();
}

function desenharRadar() {
  push(); translate(width - 170, 20); fill(0, 150); stroke(0, 255, 0); rect(0, 0, 150, 150, 5);
  let sc = 0.03; for (let z of zumbis) {
    let zx = (z.x-jogador.x)*sc + 75; let zy = (z.y-jogador.y)*sc + 75;
    if (zx>0 && zx<150 && zy>0 && zy<150) { fill(z.boss?"orange":"red"); noStroke(); ellipse(zx, zy, z.boss?8:4); }
  }
  fill(0, 255, 0); ellipse(75, 75, 5); pop();
}

function desenharHUD() {
  fill(255); textAlign(LEFT); textSize(18);
  text("VIDA: " + floor(vidas) + "% | ROUND: " + round + " | BALAS: " + munição, 20, 35);
  fill(255, 255, 0); text("GRANA: $" + moedas, 20, 60);
}

function desenharMenu() {
  background(10); textAlign(CENTER); fill(255, 0, 0); textSize(60);
  text("ZOMBIE SURVIVAL", width/2, height/2 - 40);
  fill(150, 0, 0); textSize(20); text("PROJETO OLHAR VERMELHO - VERSÃO 2.0", width/2, height/2);
  fill(255); textSize(18); text("CLIQUE PARA JOGAR", width/2, height/2 + 50);
}

// --- UTILITÁRIOS ---
function spawnZumbi(isBoss = false) {
  let ang = random(TWO_PI); let d = random(800, 1000);
  zumbis.push({ x: jogador.x + cos(ang)*d, y: jogador.y + sin(ang)*d, vel: isBoss ? 1.4 : 2.2 + (round*0.1),
    vida: isBoss ? (20 + round*10) : (3 + round), tam: isBoss ? 90 : 35, boss: isBoss, hit: 0 });
}
function passarRound() { round++; zumbisRestantes = 8 + (round * 5); moedas += 250; }
function podeMover(x, y) { for (let o of obstaculos) { if (x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h) return false; } return true; }
function atirar() { if (munição <= 0) return; munição--; tremor = 8; let ang = atan2(mouseY - height/2, mouseX - width/2); tiros.push({x: jogador.x, y: jogador.y, origemX: jogador.x, origemY: jogador.y, vx: cos(ang)*24, vy: sin(ang)*24}); }
function gerarMapa() { for (let i = 0; i < 40; i++) { let ox = random(-2000, 2000); let oy = random(-2000, 2000); if (dist(ox, oy, 0, 0) > 400) obstaculos.push({ x: ox, y: oy, w: random(100, 400), h: random(100, 400) }); } }
function mousePressed() { if (modo === "MENU") { fullscreen(true); modo = "FLASHBACK"; timerCena = millis(); } else if (modo === "JOGO" && nivelArma !== "METRALHADORA") atirar(); }
function keyPressed() { if (vidas <= 0 && key === 'r') resetarDados(); if (key === 'l' && modo !== "MENU" && modo !== "FLASHBACK") modo = (modo === "JOGO" ? "LOJA" : "JOGO"); if (modo === "LOJA") { if (key === '1' && moedas >= 50) { munição += 60; moedas -= 50; } if (key === '2' && moedas >= 400) { nivelArma = "ESCOPETA"; danoArma = 6; moedas -= 400; } if (key === '3' && moedas >= 800) { nivelArma = "METRALHADORA"; danoArma = 2; moedas -= 800; } if (key === '4' && moedas >= 200) { vidas = 100; moedas -= 200; } } }
function mostrarLoja() { background(0, 200); fill(255); textAlign(CENTER); textSize(30); text("LOJA [L] VOLTAR", width/2, 100); text("1. Balas($50) | 2. Escopeta($400) | 3. Metralhadora($800) | 4. Vida($200)", width/2, height/2); }
function exibirGameOver() { background(0); fill(255, 0, 0); textAlign(CENTER); textSize(50); text("VOCÊ MORREU", width/2, height/2); textSize(20); text("ROUND " + round + " | APERTE [ R ]", width/2, height/2 + 50); }
function desenharMira() { stroke(255, 0, 0); noFill(); ellipse(mouseX, mouseY, 20); line(mouseX-15, mouseY, mouseX+15, mouseY); line(mouseX, mouseY-15, mouseX, mouseY+15); }
function desenharMarcaAgua() { fill(255, 30); textAlign(RIGHT); text("IZAQUE v2.0", width-10, height-10); }
function resetarDados() { vidas = 100; moedas = 0; round = 1; zumbisRestantes = 8; munição = 60; nivelArma = "PISTOLA"; danoArma = 1; zumbis = []; tiros = []; drops = []; jogador = createVector(width/2, height/2); modo = "JOGO"; }
