import html, subprocess
E=html.escape
FONTS=open('/tmp/jpdf/fonts/local.css').read()
IMG='/tmp/jpdf/v3/img'
CSS=FONTS+r'''
@page { size:A4; margin:21mm 20mm 22mm 20mm; background:#F6F3EC url(file://IMG/c2/page-clean.jpg) no-repeat -20mm -21mm; background-size:210mm 297mm;
  @top-center { content:""; width:170mm; border-bottom:.6pt solid #CDBF9F; vertical-align:bottom; margin-bottom:8mm }
  @bottom-left { content:"JORNADA DE TRANSFORMAÇÃO INTERIOR  ·  PLANNER PRESENÇA"; width:120mm; border-top:.6pt solid #CDBF9F; font:700 6pt Manrope; letter-spacing:.22em; color:#535C3D; vertical-align:top; text-align:left; margin-top:5mm; padding-top:3.2mm }
  @bottom-right { content:string(sec); width:50mm; border-top:.6pt solid #CDBF9F; font:700 6pt Manrope; letter-spacing:.22em; color:#8E7840; vertical-align:top; text-align:right; margin-top:5mm; padding-top:3.2mm }
}
@page cover { margin:0; background:#535C3D url(file://IMG/c3/cover.jpg) no-repeat; background-size:210mm 297mm;
  @top-center{content:none;border:0} @bottom-left{content:none;border:0} @bottom-right{content:none;border:0} }
html{ font-family:Manrope; font-size:9.6pt; color:#3E332D; line-height:1.5 }
body{ margin:0 }
.sec{ string-set:sec content(); display:block; height:0; overflow:hidden; visibility:hidden; font-size:1pt }
section.pg{ break-before:page; position:relative }
.top{ padding-top:1mm; display:flex; justify-content:space-between; align-items:flex-start }
.kick{ font:700 6.8pt Manrope; letter-spacing:.3em; color:#8E7840; text-transform:uppercase }
h1{ font:400 25pt/1.1 Fraunces; color:#535C3D; margin:2mm 0 1.5mm }
h1 em{ font-style:italic }
.sub{ font:italic 400 11pt/1.4 Fraunces; color:#4A3830; margin:0 0 6mm }
.lab{ font:700 6.6pt Manrope; letter-spacing:.2em; color:#535C3D; text-transform:uppercase; margin:5.2mm 0 .6mm }
.hint{ font:400 7.8pt Manrope; color:#7C6E63; margin:0 0 .4mm }
.ln{ height:8.2mm; border-bottom:.6pt solid #CFC3AE }
.two{ display:flex; gap:9mm } .two > div{ flex:1 }
.rate{ display:flex; align-items:center; margin:1.6mm 0 }
.rate .n{ width:34mm; font:500 9pt Manrope; color:#4A3830 }
.rate .c{ width:6.2mm; height:6.2mm; border:.7pt solid #B69A5C; border-radius:50%; margin-right:2.1mm; font:500 6.6pt/6.2mm Manrope; text-align:center; color:#8E7840 }
.rate .d1{ margin-left:3mm; width:13mm; height:6.2mm; border:.7pt solid #CFC3AE; border-radius:1.4mm; font:700 5.4pt/6.2mm Manrope; letter-spacing:.12em; color:#A39584; text-align:center }
.moods{ display:flex; gap:2.6mm; margin-top:1.4mm }
.mood{ flex:1; border:.7pt solid #D8CDBD; border-radius:2mm; background:rgba(255,255,255,.55); text-align:center; padding:2.2mm 0 1.8mm; font:500 8pt Manrope; color:#4A3830 }
.mood i{ display:block; width:3.6mm; height:3.6mm; border:.7pt solid #B69A5C; border-radius:50%; margin:0 auto 1.2mm }
.checks{ display:flex; flex-wrap:wrap; gap:1.6mm 7mm; margin-top:1.4mm }
.chk{ font:500 8.6pt Manrope; color:#4A3830 }
.chk i{ display:inline-block; width:3.4mm; height:3.4mm; border:.7pt solid #B69A5C; border-radius:.7mm; vertical-align:-.6mm; margin-right:2mm }
.date{ text-align:right }
.date .lab{ margin-top:0 }
.date .ln{ width:52mm; height:7mm }
/* capa */
.cover{ page:cover; width:210mm; height:297mm; position:relative; color:#F6F3EC }
.cover .frame{ position:absolute; left:9mm; top:9mm; right:9mm; bottom:9mm; border:.7pt solid rgba(182,154,92,.75) }
.cover .series{ position:absolute; left:22mm; top:24mm; font:700 7pt Manrope; letter-spacing:.34em; color:#C9AE6E }
.cover .tt{ position:absolute; left:21mm; top:112mm; width:120mm; font:400 50pt/1.02 Fraunces; color:#F6F3EC }
.cover .tt em{ font-style:italic; color:#E9DDBE }
.cover .rule{ position:absolute; left:22mm; top:170mm; width:22mm; height:1.2pt; background:#C9AE6E }
.cover .lede{ position:absolute; left:22mm; top:177mm; width:84mm; font:italic 400 13pt/1.5 Fraunces; color:#E5DCCB }
.cover .own{ position:absolute; left:22mm; top:214mm; width:80mm }
.cover .own .l{ font:700 6.8pt Manrope; letter-spacing:.3em; color:#C9AE6E }
.cover .own .ln{ border-bottom:.7pt solid rgba(229,220,203,.7); height:12mm }
.cover .foot{ position:absolute; left:22mm; right:22mm; bottom:21mm; display:flex; justify-content:space-between; align-items:flex-end }
.cover .wm small{ display:block; font:700 6.6pt Manrope; letter-spacing:.3em; color:#C9AE6E; margin-bottom:1mm }
.cover .wm span{ font:italic 500 15pt Fraunces; color:#F6F3EC }
.cover .au{ font:700 7.4pt Manrope; letter-spacing:.3em; color:#F6F3EC }
/* como usar */
ol.steps{ list-style:none; padding:0; margin:0 0 4mm; counter-reset:s }
ol.steps li{ counter-increment:s; position:relative; padding-left:11mm; margin-bottom:3.4mm; font-size:9.8pt; line-height:1.55 }
ol.steps li:before{ content:counter(s); position:absolute; left:0; top:-1.2mm; font:400 17pt/1 Fraunces; color:#B69A5C }
ol.steps b{ color:#4A3830; font-weight:700 }
h3{ font:500 13pt Fraunces; color:#535C3D; margin:6mm 0 1.6mm }
p{ margin:0 0 2mm; font-size:9.8pt; line-height:1.6 }
.quote{ margin-top:9mm; border:.8pt solid #B69A5C; border-radius:2mm; padding:6mm 7mm; background:rgba(255,255,255,.5); position:relative }
.quote p{ font:italic 400 14pt/1.45 Fraunces; color:#535C3D; margin:0 }
.quote .o{ position:absolute; left:7mm; top:-1.6mm; width:3mm; height:3mm; background:#B69A5C; transform:rotate(45deg) }
/* mapa */
.grid{ display:flex; flex-wrap:wrap; gap:3.4mm; margin:2mm 0 6mm }
.cell{ width:25.2mm; height:26mm; border:.7pt solid #D8CDBD; border-radius:2mm; background:rgba(255,255,255,.55); padding:2mm 2.4mm; box-sizing:border-box; font:400 13pt Fraunces; color:#8E7840 }
'''.replace('IMG/',IMG+'/')
pages=[]
def ln(n): return '<div class="ln"></div>'*n
def field(label,n,hint=None): return f'<div class="lab">{E(label)}</div>'+(f'<div class="hint">{E(hint)}</div>' if hint else '')+ln(n)
def rate(names,d1=False):
    out=''
    for nm in names:
        out+=f'<div class="rate"><span class="n">{E(nm)}</span>'+''.join(f'<span class="c">{i}</span>' for i in range(1,11))+('<span class="d1">DIA 1</span>' if d1 else '')+'</div>'
    return out
AREAS=['Paz interior','Vida com Deus','Cuidado comigo','Relacionamentos']
def page(sec,kick,title,sub,body,date=False):
    head=f'<div class="top"><div><div class="kick">{E(kick)}</div><h1>{title}</h1></div>'+('<div class="date"><div class="lab">Data</div><div class="ln"></div></div>' if date else '')+'</div>'
    pages.append(f'<section class="pg"><span class="sec">{E(sec)}</span>{head}'+(f'<p class="sub">{E(sub)}</p>' if sub else '')+body+'</section>')
# capa
pages.append('''<section class="cover"><div class="frame"></div><div class="series">JORNADA DE TRANSFORMAÇÃO INTERIOR</div>
<div class="tt">Planner<br><em>Presença</em></div><div class="rule"></div>
<div class="lede">30 dias para registrar, com calma, o que Deus está fazendo em você.</div>
<div class="own"><div class="l">ESTE PLANNER PERTENCE A</div><div class="ln"></div></div>
<div class="foot"><div class="wm"><small>Jornada de</small><span>Transformação Interior</span></div><div class="au">JORDANA CANTARELLI</div></div></section>''')
# como usar (passo 6 da pausa Selá retirado; o antigo 7 vira 6)
steps=[('Uma página por dia, durante 30 dias.','Cinco minutos bastam. Escolha um horário que caiba na sua rotina e volte a ele.'),
('Comece marcando como você está.','Sem julgamento. O registro honesto é o que permite ver a mudança depois.'),
('Marque o que você fez na Jornada.','Leitura ou aula, devocional, exercício do Caderno, oração. Não precisa ser tudo, todo dia.'),
('Escreva a Palavra que ficou com você e o que percebeu em si mesma.','Uma frase já vale.'),
('Defina um passo pequeno.','Algo que caiba no dia de hoje.'),
('No fim, compare o primeiro e o último dia.','A página "Minha evolução em 30 dias" é para isso.')]
body='<ol class="steps">'+''.join(f'<li><b>{E(a)}</b> {E(b)}</li>' for a,b in steps)+'</ol>'
body+='<h3>Se você perder um dia</h3><p>Não recomece do zero e não tente compensar. Continue de onde parou. O planner acompanha a sua vida real, não uma sequência perfeita.</p>'
body+='<h3>Imprima ou preencha na tela</h3><p>Você pode imprimir as páginas ou escrever sobre o PDF no celular ou tablet, com um aplicativo de anotações.</p>'
body+='<div class="quote"><span class="o"></span><p>Você não precisa começar esta jornada perfeita. Você só precisa começar presente.</p></div>'
page('COMO USAR','Antes de começar','Como usar este planner','Ele não é uma tarefa a mais. É o lugar onde você enxerga a sua caminhada.',body)
# dia zero
body='<div class="two"><div>'+field('Data de início',1)+'</div><div>'+field('Módulo em que estou',1)+'</div></div>'
body+=field('Como eu chego hoje',2,'O que sinto, o que me cansa, o que me preocupa.')
body+=field('O que eu quero que seja diferente daqui a 30 dias',2)
body+=field('O que costuma me fazer desistir',2)
body+=field('O que vai me ajudar a continuar',1,'Um horário, um lugar, uma pessoa.')
body+='<div class="lab">Como estou em cada área hoje</div><div class="hint">De 1 (muito difícil) a 10 (muito bem).</div>'+rate(AREAS)
body+=field('Minha oração para estes 30 dias',4)
page('PONTO DE PARTIDA','Dia zero','Meu ponto de partida','Registre como você chega. Daqui a 30 dias você volta a esta página.',body)
# mapa (sem as marcas de pausa semanal)
body='<div class="grid">'+''.join(f'<div class="cell">{i}</div>' for i in range(1,31))+'</div>'
body+='<div class="two"><div>'+field('Dias que registrei',1)+'</div><div>'+field('Minha maior sequência',1)+'</div></div>'
body+=field('Uma palavra para esta jornada',2)
page('MAPA DOS 30 DIAS','Visão geral','Meus 30 dias','Marque cada dia registrado. Um traço, um coração, o que fizer sentido para você.',body)
# dias (sem a opção Check-in)
for d in range(1,31):
    b='<div class="lab">Como estou hoje</div><div class="moods">'+''.join(f'<div class="mood"><i></i>{m}</div>' for m in ['Difícil','Cansada','Normal','Bem','Ótima'])+'</div>'
    b+='<div class="lab">Hoje, na jornada, eu fiz</div><div class="checks">'+''.join(f'<span class="chk"><i></i>{c}</span>' for c in ['Leitura ou aula','Devocional','Exercício do Caderno','Oração'])+'</div>'
    b+=field('A palavra que ficou comigo',3,'Um versículo, uma frase da leitura, uma declaração.')
    b+=field('O que percebi em mim hoje',5,'Um pensamento que se repetiu, uma reação, algo que mudou.')
    b+=field('O que eu entrego a Deus',3)
    b+=field('Um passo pequeno para hoje',2)
    b+=field('Sou grata por',3)
    page(f'DIA {d} DE 30','Planner Presença',f'Dia {d}',None,b,date=True)
# evolução
body='<div class="two"><div>'+field('Como eu cheguei',3)+'</div><div>'+field('Como eu estou hoje',3)+'</div></div>'
body+='<div class="lab">Como estou em cada área agora</div><div class="hint">Anote ao lado a nota do primeiro dia.</div>'+rate(AREAS,True)
body+=field('O que eu não carrego mais',2)
body+=field('O que Deus fez em mim',2)
body+=field('O que eu decido manter daqui para frente',2)
body+=field('Uma carta curta para mim mesma',4)
page('MINHA EVOLUÇÃO','Dia 30','Minha evolução em 30 dias','Volte à página "Meu ponto de partida" e compare.',body)
doc=f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Planner Presença · Jornada de Transformação Interior</title><style>{CSS}</style></head><body>{"".join(pages)}</body></html>'
open('/tmp/pl/new/planner.html','w').write(doc)
subprocess.run(['/usr/local/bin/weasyprint','-q','/tmp/pl/new/planner.html','/tmp/pl/new/planner-presenca-30-dias.pdf'],check=True)
