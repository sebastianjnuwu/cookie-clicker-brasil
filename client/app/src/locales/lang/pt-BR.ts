// File: client/src/locales/lang/pt-BR.ts
// Project: Cookie Clicker Online
// Description: Portuguese (Brazil) translation for Cookie Clicker Online

// @lang/pt-BR
const translation = {
  cookie: {
    message: "Este site usa cookies para deixar sua experiência ainda mais gostosa. Ao continuar, você concorda com nossa <a style='color: var(--text-color-dark);' data-bs-toggle='modal' data-bs-target='#policy_modal'>Política de Privacidade</a> e <a style='color: var(--text-color-dark);' data-bs-toggle='modal' data-bs-target='#terms_modal'>Termos de Uso</a>.",
    accept: "Aceito",
    reject: "Recusar"
  },
  general: {
    cookies: "Biscoitos",
    seconds: "Cliques",
    timeLabel: "Tempo:",
    start: "JA!",
    message_now: "Agora",
  },
  splashScreen: {
    splashClick: "Toque para jogar!",
    policy: "<a target='_blank' data-bs-toggle='modal' data-bs-target='#terms_modal'>Termos De Uso</a> E <a target='_blank' data-bs-toggle='modal' data-bs-target='#policy_modal'>Política De Privacidade</a>"
  },
  menu: {
    title: "Cookie Clicker",
    cookieTitle: "Cookie",
    playButton: "Jogar",
    statistics: "Estatísticas",
    shop: "Loja",
    settings: "Configurações",
  },
  ranking: {
    rankingTitle: "Ranking",
    roomCode: "Código da Sala:",
    waiting: "Aguardando...",
    messages: "Mensagens",
    startButton: "Começar",
    leaveButton: "Sair",
    restartButton: "Revanche",
  },
  game: {
    nicknameLabel: "Nome do Jogador",
    gameOptionLabel: "Escolha uma opção:",
    randomRoom: "Entre em uma sala aleatória",
    publicRoomLabel: "Sala pública:",
    gamePlayerLimit: "Limite de Jogadores",
    createRoom: "Criar uma sala",
    joinRoom: "Entrar em uma sala",
    roomCodeLabel: "Código da Sala",
    gameTimeLabel: "Tempo de Jogo",
  },
  room: {
    needProfile: "Crie seu perfil (avatar e nome) antes de jogar!",
    message: {
      join: "O jogador <b>{{room_player}}</b> entrou na sala.",
      leave: "O jogador <b>{{room_player}}</b> saiu da sala.",
      rejoin: "O jogador <b>{{room_player}}</b> reentrou na sala.",
      newHost: "O jogador <b>{{room_player}}</b> agora é o dono da sala.",
    },
    no_room_player: "Parece que você não definiu seu nickname!",
    no_room_time: "Parece que você não definiu o tempo da sala!",
    time_check:
      "O tempo da sala deve ser no mínimo 10 segundos e no máximo 10 minutos!",
    no_room_code: "Parece que você não adicionou o código da sala",
    room_limit_min: "O mínimo de 2 jogadores em uma sala.",
    room_limit_max: "O máximo de 50 jogadores em uma sala.",
    no_connected: "Parece que você foi desconectado do jogo Cookie!",
    codeCopied: "Código da sala copiado!",
  },
  socket: {
    offlineCannotPlay: "Servidor offline, tente novamente em instantes!",
    disconnectedToServer: "Conexão com o servidor perdida.",
  },
  modal: {
    cancel: "Cancelar",
    confirm: "Confirmar",
  },
  err_message: {
    ROOM_NOT_FOUND: "A sala não foi encontrada!",
    ROOM_FULL: "A sala está cheia!",
    ROOM_STATE_ERROR_IN_GAME: "A partida ja começou",
    ROOM_STATE_ERROR_FINISHED: "A partida ja terminou",
    PLAYER_EXISTS: "Já existe um jogador com esse nome na sala.",
    INVALID_COOKIES: "Dados de cookies inválidos recebidos.",
    NO_PUBLIC_ROOMS_AVAILABLE: "Não há salas públicas disponíveis no momento.",
    ROOM_CODE_NOT_FOUND: "O código da sala não foi encontrado.",
    JOIN_IN_GAME: "A partida já começou, não dá mais para entrar!",
    NICK_IN_ROOM: "Já tem um jogador com esse apelido na sala.",
    NICK_REQUIRED: "Defina seu apelido antes de entrar na sala!",
    NICK_INVALID: "Apelido inválido: 3 a 13 letras ou números.",
    INVALID_ROOM_CODE: "Código da sala inválido, confira e tente de novo!",
    INVALID_ROOM_TIME: "Tempo inválido: mínimo 10 segundos, máximo 10 minutos!",
    INVALID_PLAYER_LIMIT: "Limite inválido: mínimo 2, máximo 50 jogadores!",
    INVALID_MODE: "Opção de jogo inválida!",
    NOT_ROOM_HOST: "Só o dono da sala pode iniciar!",
    NOT_ENOUGH_PLAYERS: "Precisa de pelo menos 2 jogadores para começar!",
  },
  settings: {
    sound: "Efeito Sonoro",
    music: "Música",
    volume: "Volume",
    language: "Idioma",
    avatar: "Avatar",
    editAvatar: "Perfil",
    nickname: "Apelido",
    chooseAvatar: "Escolha seu avatar",
    saveAvatar: "Salvar",
    playingAs: "Jogando como",
    loadMore: "Carregar mais",
    shuffleMore: "Mais avatares",
    nicknamePlaceholder: "Seu apelido...",
    enterNickname: "Digite seu apelido primeiro!",
    invalidNickname: "Apelido sem acentos, só letras ou números.",
    avatarSaved: "Avatar salvo com sucesso!",
    randomName: "Gerar apelido no tema"
  },
  terms: {
    title: "Termos de Uso",
    section1Title: "1. Aceitação dos Termos",
    section1Content:
      "Ao acessar e utilizar o Cookie Clicker Brasil, você concorda com estes Termos de Uso. Caso não concorde com algum dos termos, não utilize o aplicativo.",
    section2Title: "2. Descrição do Serviço",
    section2Content:
      "O Cookie Clicker Brasil é um jogo online multiplayer destinado ao entretenimento. Os jogadores podem criar salas, convidar amigos e competir em um ranking de pontuação.",
    section3Title: "3. Conduta do Usuário",
    section3Content:
      "Ao utilizar o aplicativo, você se compromete a não utilizá-lo para fins ilícitos, a não interferir no funcionamento do jogo e a respeitar os demais jogadores. O uso de trapaças ou exploração de falhas poderá resultar em banimento permanente.",
    section4Title: "4. Propriedade Intelectual",
    section4Content:
      "Todo o conteúdo visual, sonoro e de código-fonte do Cookie Clicker Brasil é protegido por direitos autorais. Você pode compartilhar o jogo com outros, mas não é permitido redistribuir, modificar ou revender seu conteúdo.",
    section5Title: "5. Isenção de Responsabilidade",
    section5Content:
      "O jogo é fornecido \"como está\", sem garantias de disponibilidade contínua. O desenvolvedor não se responsabiliza por interrupções, manutenções ou atualizações realizadas sem aviso prévio.",
    section6Title: "6. Alterações nestes Termos",
    section6Content:
      "O desenvolvedor reserva-se o direito de alterar estes Termos de Uso a qualquer momento. O uso continuado do aplicativo após eventuais alterações constitui aceitação das novas condições.",
  },
  policy: {
    title: "Política de Privacidade",
    section1Title: "1. Informações Coletadas",
    section1Content:
      "O Cookie Clicker Brasil coleta apenas as informações estritamente necessárias para o funcionamento do jogo, como nickname, código da sala e pontuação. Nenhum dado pessoal identificável é coletado ou armazenado em servidores.",
    section2Title: "2. Cookies e Dados Locais",
    section2Content:
      "Utilizamos cookies e armazenamento local exclusivamente para salvar suas preferências (como configurações de som e música) e dados de sessão no navegador. Você pode recusar os cookies, porém algumas funcionalidades poderão ser afetadas.",
    section3Title: "3. Informações do Dispositivo",
    section3Content:
      "No aplicativo para Android, poderemos acessar informações básicas do dispositivo, como versão do aplicativo, exclusivamente para verificação de atualizações. Nenhum dado é compartilhado com terceiros.",
    section4Title: "4. Serviços de Terceiros",
    section4Content:
      "Utilizamos o Google AdSense para exibição de anúncios publicitários. O Google poderá utilizar cookies para personalizar os anúncios exibidos. Consulte a <a href='https://policies.google.com/privacy' target='_blank' class='underline font-bold'>Política de Privacidade do Google</a> para mais informações.",
    section5Title: "5. Segurança dos Dados",
    section5Content:
      "Seus dados são transmitidos de forma criptografada. No entanto, nenhum método de transmissão pela internet é completamente seguro, e não podemos garantir segurança absoluta.",
    section6Title: "6. Seus Direitos",
    section6Content:
      "Você pode apagar seus dados a qualquer momento limpando o cache do navegador ou desinstalando o aplicativo. Não mantemos registros persistentes em servidores.",
    section7Title: "7. Contato",
    section7Content:
      "Em caso de dúvidas referentes a esta Política de Privacidade, entre em contato pelo e-mail: <a href='mailto:sebastianjnuwu@gmail.com' class='underline font-bold'>sebastianjnuwu@gmail.com</a>",
  },
  update: {
    title: "Nova versão disponível!",
    download: "Baixar"
  }
};

export default translation;
