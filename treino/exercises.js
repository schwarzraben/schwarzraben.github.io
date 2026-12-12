'use strict';
/* Biblioteca de exercícios: fotos (free-exercise-db, domínio público), músculos trabalhados,
   execução e erros comuns. A chave é o nome do exercício como aparece nas fichas. */

const MUSCLES = {
  peito: 'Peito', ombros: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps', antebraco: 'Antebraço',
  abdomen: 'Abdômen', obliquos: 'Oblíquos', costas: 'Costas', trapezio: 'Trapézio', lombar: 'Lombar',
  gluteos: 'Glúteos', quadriceps: 'Quadríceps', posteriores: 'Posterior de coxa', adutores: 'Adutores',
  abdutores: 'Glúteo médio', panturrilhas: 'Panturrilhas'
};

// [nome, foto, músculos principais, secundários, execução, erros comuns]
const EX_LIST = [
  ['Agachamento livre', 'Barbell_Full_Squat', ['quadriceps', 'gluteos'], ['posteriores', 'lombar', 'abdomen'],
    ['Barra apoiada no trapézio, pés na largura dos ombros e pontas levemente para fora.', 'Puxe o ar, trave o abdômen e desça empurrando o quadril para trás e os joelhos para fora, até a coxa passar da linha do joelho.', 'Suba empurrando o chão com o pé inteiro, soltando o ar no final.'],
    ['Joelhos caindo para dentro na subida.', 'Calcanhar saindo do chão ou coluna arredondando no fundo.']],
  ['Leg press 45°', 'Leg_Press', ['quadriceps', 'gluteos'], ['posteriores', 'adutores'],
    ['Costas e quadril colados no encosto, pés no meio da plataforma na largura do quadril.', 'Destrave e desça controlando (2 segundos) até os joelhos formarem cerca de 90°.', 'Empurre com o pé inteiro sem travar totalmente os joelhos no alto.'],
    ['Quadril descolando do banco no fundo (lombar arredonda).', 'Travar os joelhos esticados no topo.']],
  ['Agachamento búlgaro', 'Split_Squat_with_Dumbbells', ['quadriceps', 'gluteos'], ['posteriores', 'adutores'],
    ['Um pé apoiado atrás num banco, o da frente a um passo largo de distância. Halteres nas mãos.', 'Desça na vertical até o joelho de trás quase tocar o chão, tronco levemente inclinado à frente.', 'Suba empurrando com o calcanhar da perna da frente. Faça todas as repetições de um lado e troque.'],
    ['Pé da frente muito perto do banco (joelho passa muito da ponta do pé).', 'Perder o equilíbrio por pressa: desça devagar.']],
  ['Cadeira extensora', 'Leg_Extensions', ['quadriceps'], [],
    ['Ajuste o encosto para o joelho ficar alinhado ao eixo da máquina e o rolo acima do tornozelo.', 'Estenda as pernas até quase travar e segure 1 segundo contraindo a coxa.', 'Desça devagar (2 a 3 segundos) sem deixar o peso bater.'],
    ['Jogar o peso com impulso.', 'Tirar o quadril do banco para levantar mais carga.']],
  ['Panturrilha em pé', 'Standing_Calf_Raises', ['panturrilhas'], [],
    ['Ponta dos pés na borda do degrau, joelhos estendidos sem travar.', 'Desça o calcanhar até sentir alongar bem a panturrilha.', 'Suba o mais alto possível e segure 1 segundo no topo.'],
    ['Repetições curtas e rápidas, sem amplitude.', 'Dobrar os joelhos para ajudar.']],
  ['Panturrilha sentado', 'Seated_Calf_Raise', ['panturrilhas'], [],
    ['Sente com o apoio sobre o fim das coxas e a ponta dos pés na plataforma.', 'Desça o calcanhar até alongar.', 'Suba até o máximo e segure 1 segundo.'],
    ['Usar impulso do corpo.', 'Amplitude pela metade.']],
  ['Abdominal na polia', 'Cable_Crunch', ['abdomen'], ['obliquos'],
    ['De joelhos de frente para a polia alta, corda segurada ao lado da cabeça.', 'Enrole o tronco levando as costelas em direção ao quadril, soltando o ar.', 'Volte devagar até alongar o abdômen. O quadril fica parado.'],
    ['Puxar com os braços em vez do abdômen.', 'Sentar nos calcanhares (vira movimento de quadril).']],
  ['Supino reto com halteres', 'Dumbbell_Bench_Press', ['peito'], ['triceps', 'ombros'],
    ['Deitado no banco, pés firmes no chão, escápulas juntas e para baixo.', 'Desça os halteres até a altura do peito, cotovelos a uns 45° do corpo.', 'Empurre para cima soltando o ar, aproximando os halteres no topo sem bater.'],
    ['Cotovelos abertos a 90° (sobrecarrega o ombro).', 'Descer só até a metade.']],
  ['Supino inclinado com halteres', 'Incline_Dumbbell_Press', ['peito'], ['ombros', 'triceps'],
    ['Banco inclinado a 30°, escápulas juntas, pés no chão.', 'Desça os halteres até a parte de cima do peito, cotovelos a 45°.', 'Empurre para cima e levemente para dentro.'],
    ['Banco muito inclinado (vira exercício de ombro).', 'Arquear demais a lombar.']],
  ['Supino reto com barra', 'Barbell_Bench_Press_-_Medium_Grip', ['peito'], ['triceps', 'ombros'],
    ['Olhos embaixo da barra, mãos um pouco mais largas que os ombros, escápulas travadas.', 'Desça a barra controlando até tocar a linha do mamilo.', 'Empurre para cima e levemente para trás, soltando o ar.'],
    ['Quicar a barra no peito.', 'Tirar o quadril do banco.']],
  ['Desenvolvimento com halteres', 'Dumbbell_Shoulder_Press', ['ombros'], ['triceps', 'trapezio'],
    ['Sentado com encosto reto, halteres na altura das orelhas, palmas para frente.', 'Empurre para cima até quase estender os braços, sem bater os halteres.', 'Desça controlando até a altura das orelhas.'],
    ['Arquear a lombar para empurrar.', 'Descer pouco, só meio movimento.']],
  ['Desenvolvimento militar', 'Standing_Military_Press', ['ombros'], ['triceps', 'trapezio', 'abdomen'],
    ['Em pé, barra apoiada na frente dos ombros, glúteos e abdômen contraídos.', 'Empurre a barra para cima, passando o rosto, até os braços estenderem.', 'Desça controlando até a frente dos ombros.'],
    ['Jogar o quadril para frente e arquear a lombar.', 'Usar impulso das pernas.']],
  ['Elevação lateral', 'Side_Lateral_Raise', ['ombros'], ['trapezio'],
    ['Em pé, halteres ao lado do corpo, cotovelos levemente dobrados.', 'Eleve os braços pelas laterais até a altura dos ombros, liderando com os cotovelos.', 'Desça devagar, em 2 a 3 segundos.'],
    ['Subir acima dos ombros e encolher o trapézio.', 'Balançar o tronco para levantar mais peso.']],
  ['Rosca direta com barra', 'Barbell_Curl', ['biceps'], ['antebraco'],
    ['Em pé, pegada na largura dos ombros, palmas para cima, cotovelos colados ao corpo.', 'Suba a barra dobrando só os cotovelos, contraindo o bíceps no topo.', 'Desça devagar até estender os braços.'],
    ['Balançar o tronco (roubar).', 'Cotovelos indo para frente na subida.']],
  ['Tríceps corda', 'Triceps_Pushdown_-_Rope_Attachment', ['triceps'], [],
    ['De frente para a polia alta, cotovelos colados ao corpo e corda na altura do peito.', 'Empurre para baixo e abra a corda no final, estendendo totalmente os braços.', 'Volte devagar até os antebraços passarem da horizontal.'],
    ['Cotovelos saindo do lugar.', 'Inclinar o corpo sobre a corda para usar o peso do tronco.']],
  ['Tríceps na polia', 'Triceps_Pushdown', ['triceps'], [],
    ['De frente para a polia alta, barra reta, cotovelos colados ao corpo.', 'Empurre até estender totalmente os braços.', 'Volte devagar sem os cotovelos subirem.'],
    ['Cotovelos abrindo para os lados.', 'Movimento curto sem estender o braço.']],
  ['Rosca martelo', 'Hammer_Curls', ['biceps', 'antebraco'], [],
    ['Em pé, halteres ao lado do corpo com as palmas viradas uma para a outra.', 'Suba os halteres mantendo a pegada neutra e os cotovelos parados.', 'Desça controlando.'],
    ['Girar o punho durante o movimento.', 'Balançar o corpo.']],
  ['Levantamento terra romeno', 'Romanian_Deadlift', ['posteriores', 'gluteos'], ['lombar', 'antebraco'],
    ['Em pé com a barra na frente das coxas, joelhos levemente dobrados e fixos.', 'Empurre o quadril para trás deslizando a barra rente às pernas até sentir alongar a parte de trás da coxa (meio da canela).', 'Volte contraindo glúteo, com a coluna sempre reta.'],
    ['Arredondar a coluna para descer mais.', 'Dobrar demais os joelhos (vira agachamento).']],
  ['Levantamento terra', 'Barbell_Deadlift', ['lombar', 'gluteos', 'posteriores'], ['quadriceps', 'trapezio', 'antebraco', 'costas'],
    ['Barra sobre o meio do pé, pegada logo fora das pernas, peito aberto e coluna neutra.', 'Puxe o ar, trave o abdômen e empurre o chão, levando a barra rente às pernas.', 'Termine em pé com glúteo contraído e desça pelo mesmo caminho.'],
    ['Coluna arredondada na saída.', 'Barra longe do corpo.']],
  ['Elevação pélvica', 'Barbell_Hip_Thrust', ['gluteos'], ['posteriores'],
    ['Costas apoiadas no banco na linha das escápulas, barra (com proteção) sobre o quadril, pés na largura do quadril.', 'Empurre o quadril para cima até o tronco ficar alinhado às coxas, queixo para o peito.', 'Segure 1 segundo contraindo o glúteo e desça controlando.'],
    ['Arquear a lombar no topo em vez de subir com o glúteo.', 'Pés muito longe (vira posterior de coxa).']],
  ['Mesa flexora', 'Lying_Leg_Curls', ['posteriores'], ['panturrilhas'],
    ['Deitado de bruços, joelhos logo fora do banco e rolo acima dos calcanhares.', 'Dobre os joelhos trazendo o rolo em direção ao glúteo.', 'Desça devagar (2 a 3 segundos).'],
    ['Quadril subindo do banco.', 'Deixar o peso cair na volta.']],
  ['Cadeira abdutora', 'Thigh_Abductor', ['abdutores', 'gluteos'], [],
    ['Sente com as costas apoiadas e as almofadas por fora dos joelhos.', 'Abra as pernas até o máximo e segure 1 segundo.', 'Volte devagar sem deixar as placas baterem.'],
    ['Movimento rápido e curto.', 'Jogar o tronco para frente e para trás.']],
  ['Cadeira adutora', 'Thigh_Adductor', ['adutores'], [],
    ['Sente com as almofadas por dentro dos joelhos.', 'Feche as pernas até juntar e segure 1 segundo.', 'Abra devagar até sentir alongar.'],
    ['Abrir além do confortável.', 'Usar impulso.']],
  ['Pallof press na polia', 'Pallof_Press', ['abdomen', 'obliquos'], ['ombros'],
    ['De lado para a polia na altura do peito, segure o pegador com as duas mãos junto ao peito.', 'Empurre os braços para frente e segure 2 segundos sem deixar o tronco girar.', 'Volte ao peito. Faça os dois lados.'],
    ['Deixar o tronco girar para o lado da polia.', 'Ficar muito perto da polia (fica fácil demais).']],
  ['Puxada frontal', 'Wide-Grip_Lat_Pulldown', ['costas'], ['biceps', 'ombros', 'antebraco'],
    ['Sentado com as coxas presas, pegada um pouco mais larga que os ombros.', 'Puxe a barra até a parte de cima do peito levando os cotovelos para baixo e para trás, peito aberto.', 'Volte devagar até esticar bem os braços.'],
    ['Puxar atrás da nuca.', 'Jogar o tronco para trás para ajudar.']],
  ['Remada baixa', 'Seated_Cable_Rows', ['costas'], ['biceps', 'ombros', 'lombar'],
    ['Sentado, pés apoiados, joelhos levemente dobrados, coluna reta.', 'Puxe o triângulo até o abdômen, juntando as escápulas.', 'Volte esticando os braços sem arredondar as costas.'],
    ['Balançar o tronco para frente e para trás.', 'Encolher os ombros em direção às orelhas.']],
  ['Remada unilateral com halter', 'One-Arm_Dumbbell_Row', ['costas'], ['biceps', 'ombros'],
    ['Joelho e mão do mesmo lado apoiados no banco, coluna reta e paralela ao chão.', 'Puxe o halter em direção ao quadril, cotovelo rente ao corpo.', 'Desça até alongar as costas. Faça os dois lados.'],
    ['Girar o tronco para subir o halter.', 'Puxar em direção ao ombro em vez do quadril.']],
  ['Face pull', 'Face_Pull', ['ombros', 'trapezio'], ['costas'],
    ['Corda na polia alta, na altura dos olhos.', 'Puxe a corda em direção ao rosto abrindo os cotovelos e girando as mãos para trás.', 'Volte devagar.'],
    ['Carga alta demais (vira remada).', 'Cotovelos abaixo das mãos.']],
  ['Rosca Scott', 'Preacher_Curl', ['biceps'], ['antebraco'],
    ['Axilas apoiadas no topo do banco Scott, braços apoiados.', 'Suba a barra contraindo o bíceps, sem tirar o braço do apoio.', 'Desça devagar até quase estender (sem travar o cotovelo).'],
    ['Deixar cair no final (machuca o cotovelo).', 'Levantar o cotovelo do apoio.']],
  ['Tríceps testa', 'EZ-Bar_Skullcrusher', ['triceps'], ['antebraco'],
    ['Deitado, barra W acima do peito com braços estendidos.', 'Dobre só os cotovelos levando a barra em direção à testa.', 'Estenda os braços de volta, cotovelos apontando para o teto.'],
    ['Cotovelos abrindo para os lados.', 'Mover os ombros junto (vira supino).']],
  ['Rosca alternada', 'Dumbbell_Alternate_Bicep_Curl', ['biceps'], ['antebraco'],
    ['Em pé, halteres ao lado do corpo.', 'Suba um halter girando a palma para cima, cotovelo parado.', 'Desça controlando e alterne.'],
    ['Balançar o corpo.', 'Descer rápido.']],
  ['Rosca inversa', 'Reverse_Barbell_Curl', ['antebraco', 'biceps'], [],
    ['Em pé, barra com pegada pronada (palmas para baixo) na largura dos ombros.', 'Suba dobrando os cotovelos, punhos retos.', 'Desça devagar.'],
    ['Punhos dobrando para baixo.', 'Carga alta demais.']],
  ['Rosca de punho', 'Palms-Up_Barbell_Wrist_Curl_Over_A_Bench', ['antebraco'], [],
    ['Ajoelhado, antebraços apoiados no banco e punhos para fora, palmas para cima.', 'Dobre os punhos para cima o máximo possível.', 'Desça até alongar.'],
    ['Mover o antebraço.', 'Amplitude curta.']],
  ['Remada curvada com barra', 'Bent_Over_Barbell_Row', ['costas'], ['biceps', 'lombar', 'ombros'],
    ['Tronco inclinado a uns 45°, joelhos levemente dobrados, coluna reta.', 'Puxe a barra até o umbigo, juntando as escápulas.', 'Desça controlando sem perder a postura.'],
    ['Levantar o tronco a cada repetição.', 'Arredondar as costas.']],
  ['Stiff', 'Stiff-Legged_Barbell_Deadlift', ['posteriores'], ['gluteos', 'lombar'],
    ['Em pé com a barra, joelhos quase estendidos.', 'Desça a barra rente às pernas empurrando o quadril para trás, coluna reta.', 'Suba contraindo glúteo e posterior.'],
    ['Arredondar a coluna.', 'Descer além da sua flexibilidade.']],
  ['Crossover', 'Cable_Crossover', ['peito'], ['ombros'],
    ['No meio do crossover, polias altas, tronco levemente inclinado à frente.', 'Junte as mãos à frente do corpo num arco, cotovelos levemente dobrados.', 'Volte devagar até alongar o peito.'],
    ['Dobrar e esticar os cotovelos (vira supino).', 'Carga alta tirando a postura.']],
  ['Barra fixa', 'Pullups', ['costas'], ['biceps', 'antebraco'],
    ['Pendurado, pegada um pouco mais larga que os ombros.', 'Puxe até o queixo passar da barra, peito em direção à barra.', 'Desça controlando até esticar os braços.'],
    ['Balançar o corpo.', 'Meia repetição.']],
  ['Mergulho nas paralelas', 'Dips_-_Triceps_Version', ['triceps'], ['peito', 'ombros'],
    ['Apoiado nas paralelas, braços estendidos, tronco reto.', 'Desça dobrando os cotovelos até cerca de 90°.', 'Empurre de volta até estender.'],
    ['Descer demais (força o ombro).', 'Cotovelos abrindo.']],
  ['Encolhimento', 'Barbell_Shrug', ['trapezio'], ['antebraco'],
    ['Em pé, barra ou halteres à frente do corpo.', 'Suba os ombros em direção às orelhas e segure 1 segundo.', 'Desça devagar.'],
    ['Girar os ombros.', 'Dobrar os cotovelos.']],
  ['Cadeira flexora', 'Seated_Leg_Curl', ['posteriores'], [],
    ['Sentado, rolo acima dos calcanhares, apoio das coxas firme.', 'Dobre os joelhos o máximo possível.', 'Volte devagar.'],
    ['Quadril saindo do banco.', 'Deixar o peso bater.']],
  ['Hack machine', 'Hack_Squat', ['quadriceps'], ['gluteos', 'posteriores'],
    ['Costas apoiadas, pés na largura do quadril no meio da plataforma.', 'Desça até a coxa ficar paralela à plataforma.', 'Suba sem travar os joelhos.'],
    ['Calcanhar saindo da plataforma.', 'Joelhos para dentro.']],
  ['Crucifixo', 'Dumbbell_Flyes', ['peito'], ['ombros'],
    ['Deitado, halteres acima do peito, cotovelos levemente dobrados.', 'Abra os braços em arco até sentir alongar o peito.', 'Feche como se abraçasse uma árvore.'],
    ['Descer além do ombro.', 'Esticar totalmente os cotovelos.']],
  ['Elevação frontal', 'Front_Dumbbell_Raise', ['ombros'], [],
    ['Em pé, halteres à frente das coxas.', 'Eleve à frente até a altura dos ombros.', 'Desça devagar.'],
    ['Balançar o tronco.', 'Subir acima dos ombros.']],
  ['Crucifixo invertido', 'Reverse_Flyes', ['ombros'], ['costas', 'trapezio'],
    ['Tronco inclinado à frente, halteres abaixo do peito.', 'Abra os braços para os lados até a linha dos ombros.', 'Desça controlando.'],
    ['Usar impulso.', 'Juntar demais as escápulas.']],
  ['Agachamento sumô', 'Plie_Dumbbell_Squat', ['quadriceps', 'adutores', 'gluteos'], ['posteriores'],
    ['Pés bem afastados, pontas para fora, halter entre as pernas.', 'Desça com o tronco reto e os joelhos na direção das pontas dos pés.', 'Suba contraindo glúteo.'],
    ['Joelhos para dentro.', 'Inclinar muito o tronco.']],
  ['Peck deck', 'Butterfly', ['peito'], ['ombros'],
    ['Sentado, costas apoiadas, braços na altura dos ombros.', 'Junte as mãos à frente contraindo o peito.', 'Volte devagar até alongar.'],
    ['Ombros indo para frente.', 'Carga que faz perder o controle.']],
  ['Afundo com halteres', 'Dumbbell_Lunges', ['quadriceps', 'gluteos'], ['posteriores'],
    ['Em pé com halteres, dê um passo largo à frente.', 'Desça até o joelho de trás quase tocar o chão.', 'Volte empurrando com a perna da frente.'],
    ['Passo curto demais.', 'Tronco caindo para frente.']],
  ['Glúteo na polia', 'One-Legged_Cable_Kickback', ['gluteos'], ['posteriores'],
    ['Tornozeleira na polia baixa, de frente para a máquina, tronco levemente inclinado.', 'Leve a perna para trás e para cima contraindo o glúteo.', 'Volte devagar sem apoiar o pé.'],
    ['Arquear a lombar para subir mais.', 'Balançar a perna.']],
  ['Prancha', 'Plank', ['abdomen'], ['obliquos', 'ombros'],
    ['Antebraços no chão, cotovelos abaixo dos ombros, corpo reto da cabeça aos pés.', 'Contraia abdômen e glúteo.', 'Segure o tempo marcado respirando normalmente.'],
    ['Quadril alto ou caindo.', 'Prender a respiração.']],
  ['Elevação de pernas', 'Hanging_Leg_Raise', ['abdomen'], ['obliquos'],
    ['Pendurado na barra ou apoiado no aparelho.', 'Suba as pernas até a altura do quadril, enrolando a pelve.', 'Desça devagar sem balançar.'],
    ['Balançar o corpo.', 'Usar só a flexão do quadril.']],
  ['Agachamento no smith', 'Smith_Machine_Squat', ['quadriceps', 'gluteos'], ['posteriores'],
    ['Barra no trapézio, pés um pouco à frente da barra.', 'Desça até a coxa passar da paralela.', 'Suba empurrando o chão.'],
    ['Pés muito para trás.', 'Joelhos para dentro.']],
  ['Pulldown', 'Close-Grip_Front_Lat_Pulldown', ['costas'], ['biceps'],
    ['Sentado, pegada fechada.', 'Puxe até o peito com os cotovelos rentes ao corpo.', 'Volte esticando bem.'],
    ['Jogar o tronco para trás.', 'Puxar com o braço em vez das costas.']]
];

const EXERCISES = {};
for (const [name, img, p, s, how, errors] of EX_LIST) EXERCISES[name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')] = { name, img, p, s, how, errors };
const exInfo = name => EXERCISES[String(name).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ')] || null;
const exImg = (info, i = 0) => info ? `img/ex/${info.img}-${i}.jpg` : null;

/* Mapa do corpo: frente e costas, com os músculos do exercício destacados. */
function bodyMap(primary = [], secondary = [], size = 'md') {
  const col = k => primary.includes(k) ? 'var(--lime)' : secondary.includes(k) ? 'rgba(212,255,58,.42)' : 'var(--s3)';
  const base = 'var(--s2)';
  const both = (fn) => fn(0) + fn(1);
  const mir = (x, side) => side ? 100 - x : x;
  const front = `
    <circle cx="50" cy="15" r="10" fill="${base}"/><rect x="45" y="24" width="10" height="8" rx="3" fill="${base}"/>
    ${both(s => `<ellipse cx="${mir(30, s)}" cy="44" rx="8" ry="7" fill="${col('ombros')}"/>`)}
    ${both(s => `<ellipse cx="${mir(41.5, s)}" cy="51" rx="9" ry="7.5" fill="${col('peito')}"/>`)}
    ${both(s => `<ellipse cx="${mir(24, s)}" cy="62" rx="5" ry="10" fill="${col('biceps')}"/>`)}
    ${both(s => `<ellipse cx="${mir(20.5, s)}" cy="84" rx="4.3" ry="11" fill="${col('antebraco')}"/>`)}
    ${both(s => `<circle cx="${mir(19, s)}" cy="100" r="3.6" fill="${base}"/>`)}
    <rect x="43" y="60" width="14" height="32" rx="5" fill="${col('abdomen')}"/>
    ${both(s => `<ellipse cx="${mir(37, s)}" cy="75" rx="4.2" ry="12" fill="${col('obliquos')}"/>`)}
    <path d="M36 92 Q50 100 64 92 L66 104 Q50 110 34 104 Z" fill="${base}"/>
    ${both(s => `<ellipse cx="${mir(33.5, s)}" cy="104" rx="3.6" ry="7" fill="${col('abdutores')}"/>`)}
    ${both(s => `<ellipse cx="${mir(40.5, s)}" cy="128" rx="7.2" ry="20" fill="${col('quadriceps')}"/>`)}
    ${both(s => `<ellipse cx="${mir(47.6, s)}" cy="121" rx="2.6" ry="11" fill="${col('adutores')}"/>`)}
    ${both(s => `<circle cx="${mir(41, s)}" cy="151" r="4.5" fill="${base}"/>`)}
    ${both(s => `<ellipse cx="${mir(41, s)}" cy="170" rx="4.6" ry="14" fill="${col('panturrilhas')}"/>`)}
    ${both(s => `<ellipse cx="${mir(41, s)}" cy="190" rx="5" ry="3" fill="${base}"/>`)}`;
  const back = `
    <circle cx="50" cy="15" r="10" fill="${base}"/>
    <path d="M40 27 L60 27 L68 42 L50 56 L32 42 Z" fill="${col('trapezio')}"/>
    ${both(s => `<ellipse cx="${mir(29, s)}" cy="45" rx="7.5" ry="7" fill="${col('ombros')}"/>`)}
    ${both(s => `<path d="M${mir(35, s)} 50 L${mir(48, s)} 57 L${mir(48, s)} 82 L${mir(39, s)} 76 Z" fill="${col('costas')}"/>`)}
    <rect x="43.5" y="83" width="13" height="13" rx="4" fill="${col('lombar')}"/>
    ${both(s => `<ellipse cx="${mir(24, s)}" cy="62" rx="5" ry="10" fill="${col('triceps')}"/>`)}
    ${both(s => `<ellipse cx="${mir(20.5, s)}" cy="84" rx="4.3" ry="11" fill="${col('antebraco')}"/>`)}
    ${both(s => `<circle cx="${mir(19, s)}" cy="100" r="3.6" fill="${base}"/>`)}
    ${both(s => `<ellipse cx="${mir(34, s)}" cy="99" rx="3.6" ry="6.5" fill="${col('abdutores')}"/>`)}
    ${both(s => `<ellipse cx="${mir(42.5, s)}" cy="106" rx="8" ry="9" fill="${col('gluteos')}"/>`)}
    ${both(s => `<ellipse cx="${mir(41, s)}" cy="133" rx="7" ry="17" fill="${col('posteriores')}"/>`)}
    ${both(s => `<circle cx="${mir(41, s)}" cy="152" r="4.2" fill="${base}"/>`)}
    ${both(s => `<ellipse cx="${mir(41, s)}" cy="168" rx="5.6" ry="13.5" fill="${col('panturrilhas')}"/>`)}
    ${both(s => `<ellipse cx="${mir(41, s)}" cy="190" rx="5" ry="3" fill="${base}"/>`)}`;
  return `<svg class="bodymap ${size}" viewBox="0 0 216 206" role="img" aria-label="Músculos trabalhados">
    <g>${front}</g><g transform="translate(116 0)">${back}</g>
    <text x="50" y="204" text-anchor="middle" font-size="9" fill="var(--muted)">Frente</text>
    <text x="166" y="204" text-anchor="middle" font-size="9" fill="var(--muted)">Costas</text></svg>`;
}
const muscleChips = info => info ? [...info.p.map(m => `<span class="chip up">${MUSCLES[m]}</span>`), ...info.s.map(m => `<span class="chip">${MUSCLES[m]}</span>`)].join(' ') : '';
