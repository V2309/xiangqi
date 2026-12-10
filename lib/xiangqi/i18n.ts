import { Difficulty, GameEndReason, Language, PieceType, RuleErrorCode, Side } from './types';

export const PIECE_EN_LABELS: Record<PieceType, string> = {
  general: 'General',
  advisor: 'Advisor',
  elephant: 'Elephant',
  horse: 'Horse',
  chariot: 'Chariot',
  cannon: 'Cannon',
  soldier: 'Soldier',
};

export interface I18nStrings {
  brandTitle: string;
  brandShort: string;
  modeAi: string;
  modePvp: string;
  modeAivai: string;
  modeOnline: string;
  chooseModeHint: string;
  back: string;
  opponent: string;
  yourSide: string;
  redAi: string;
  blackAi: string;
  pieceFace: string;
  hanziOnly: string;
  bilingualLabel: string;
  startMatch: string;
  player1: string;
  player2: string;
  redFirst: string;
  blackSecond: string;
  difficulty: Record<Difficulty, { label: string; title: string }>;
  lobby: string;
  toggleLabelTitle: string;
  toggleSoundTitle: string;
  toggleLangTitle: string;
  toggleLegalMovesTitle: string;
  you: string;
  aiPrefix: string;
  aiRed: string;
  aiBlack: string;
  redSide: string;
  blackSide: string;
  noCaptures: string;
  pause: string;
  resume: string;
  stepMove: string;
  undoShort: string;
  flipBoard: string;
  speed: string;
  speedSlow: string;
  speedNormal: string;
  speedFast: string;
  undo: string;
  hint: string;
  resign: string;
  moveLog: string;
  movesCount: (n: number) => string;
  noMovesYet: string;
  checkBanner: string;
  notYourTurnTitle: string;
  notYourTurnReason: (side: Side) => string;
  illegalMoveFallbackTitle: string;
  illegalMoveFallbackReason: string;
  victory: string;
  defeat: string;
  draw: string;
  sideWins: (side: Side) => string;
  movesStat: string;
  redStat: string;
  blackStat: string;
  toLobby: string;
  newGame: string;
  inspectBoard: string;
  resignHeadline: (winner: Side) => string;
  resignDetail: (loser: Side, moves: number) => string;
  endReasonText: (reason: GameEndReason, winner: Side | 'draw') => { headline: string; detail: string };
  ruleErrorTitle: (code?: RuleErrorCode, fallback?: string) => string;
  // Online Multiplayer
  online: {
    displayName: string;
    namePlaceholder: string;
    timeControl: string;
    minutes: (m: number) => string;
    sideRandom: string;
    quickMatch: string;
    searchingMatch: string;
    cancelSearch: string;
    createRoom: string;
    joinRoom: string;
    roomCodePlaceholder: string;
    enterRoom: string;
    resumeActiveRoom: (code: string) => string;
    waitingOpponent: string;
    shareCodeHint: string;
    roomCodeLabel: string;
    copyCode: string;
    copyLink: string;
    copied: string;
    leaveRoom: string;
    connected: string;
    disconnected: string;
    reconnecting: string;
    opponentDisconnectedCountdown: (sec: number) => string;
    offerDraw: string;
    requestUndo: string;
    rematch: string;
    rematchSent: string;
    pendingDrawReceived: string;
    pendingUndoReceived: string;
    pendingRematchReceived: string;
    pendingSent: (action: 'draw' | 'undo' | 'rematch') => string;
    accept: string;
    decline: string;
    firebaseNotConfigured: string;
    roomNotFound: string;
    roomFull: string;
    spectatorMode: string;
    yourTurnBadge: string;
    opponentTurnBadge: string;
  };
}

export const STRINGS: Record<Language, I18nStrings> = {
  vi: {
    brandTitle: 'KỲ ĐÀI CỜ TƯỚNG',
    brandShort: 'KỲ ĐÀI',
    modeAi: 'Đấu Với Máy',
    modePvp: 'Hai Người Chơi',
    modeAivai: 'Xem Máy Đấu',
    modeOnline: 'Đấu Online',
    chooseModeHint: 'Chọn chế độ để bày bàn cờ',
    back: 'Trở lại',
    opponent: 'Đối thủ',
    yourSide: 'Cầm quân',
    redAi: 'Máy Quân Đỏ',
    blackAi: 'Máy Quân Đen',
    pieceFace: 'Mặt quân',
    hanziOnly: 'Chữ Hán',
    bilingualLabel: 'Hán + Việt',
    startMatch: 'VÀO TRẬN',
    player1: 'Người chơi 1',
    player2: 'Người chơi 2',
    redFirst: 'Quân Đỏ · Đi trước',
    blackSecond: 'Quân Đen · Đi sau',
    difficulty: {
      easy: { label: 'Sơ Cấp', title: 'Tân Thủ' },
      normal: { label: 'Trung Cấp', title: 'Kỳ Thủ' },
      hard: { label: 'Cao Cấp', title: 'Đại Sư' },
    },
    lobby: 'Sảnh',
    toggleLabelTitle: 'Đổi mặt quân (Hán / Song ngữ)',
    toggleSoundTitle: 'Bật / Tắt âm thanh',
    toggleLangTitle: 'Đổi ngôn ngữ (VI / EN)',
    toggleLegalMovesTitle: 'Bật / Tắt hướng dẫn nước đi',
    you: 'Bạn',
    aiPrefix: 'Máy',
    aiRed: 'Máy Đỏ',
    aiBlack: 'Máy Đen',
    redSide: 'Quân Đỏ',
    blackSide: 'Quân Đen',
    noCaptures: 'Chưa ăn quân',
    pause: 'Tạm dừng',
    resume: 'Tiếp tục',
    stepMove: 'Đi 1 nước',
    undoShort: 'Lùi lại',
    flipBoard: 'Xoay bàn',
    speed: 'Tốc độ',
    speedSlow: 'Chậm',
    speedNormal: 'Vừa',
    speedFast: 'Nhanh',
    undo: 'Hối nước',
    hint: 'Gợi ý',
    resign: 'Xin thua',
    moveLog: 'BIÊN BẢN',
    movesCount: (n) => `${n} NƯỚC`,
    noMovesYet: 'Ván cờ chưa bắt đầu…',
    checkBanner: 'CHIẾU!',
    notYourTurnTitle: 'Chưa đến lượt',
    notYourTurnReason: (side) => `Đang là lượt Quân ${side === 'red' ? 'Đỏ' : 'Đen'}.`,
    illegalMoveFallbackTitle: 'Nước đi không hợp lệ',
    illegalMoveFallbackReason: 'Nước đi này phạm luật Cờ Tướng.',
    victory: 'CHIẾN THẮNG',
    defeat: 'THẤT BẠI',
    draw: 'HÒA CỜ',
    sideWins: (side) => `${side === 'red' ? 'ĐỎ' : 'ĐEN'} THẮNG`,
    movesStat: 'Số nước',
    redStat: 'Đỏ',
    blackStat: 'Đen',
    toLobby: 'Về Sảnh',
    newGame: 'Ván Mới',
    inspectBoard: 'Xem lại bàn cờ',
    resignHeadline: (w) => `Quân ${w === 'red' ? 'Đỏ' : 'Đen'} thắng`,
    resignDetail: (l, m) => `Quân ${l === 'red' ? 'Đỏ' : 'Đen'} xin thua sau ${m} nước.`,
    endReasonText: (reason, winner) => {
      const wLabel = winner === 'red' ? 'Đỏ' : 'Đen';
      switch (reason) {
        case 'CHECKMATE':
          return { headline: `Quân ${wLabel} chiếu bí!`, detail: `Đối phương không còn nước hóa giải thế chiếu.` };
        case 'STALEMATE':
          return { headline: `Quân ${wLabel} thắng (hết nước đi)`, detail: `Đối phương bị khốn bí không còn nước hợp lệ.` };
        case 'DRAW_REPETITION':
          return { headline: 'Hòa cờ do lặp thế 3 lần', detail: 'Hình cờ lặp lại 3 lần giống hệt nhau.' };
        case 'DRAW_60_MOVES':
          return { headline: 'Hòa cờ theo luật 60 nước', detail: 'Đã qua 60 nước không có quân nào bị ăn.' };
        case 'DRAW_INSUFFICIENT_MATERIAL':
          return { headline: 'Hòa cờ do lực lượng bất phân', detail: 'Hai bên không đủ quân để chiếu bí.' };
        case 'TIMEOUT':
          return { headline: `Quân ${wLabel} thắng (hết giờ)`, detail: 'Đối phương đã hết thời gian suy nghĩ.' };
        case 'ABANDONED':
          return { headline: `Quân ${wLabel} thắng (đối thủ thoát)`, detail: 'Đối phương đã rời trận quá thời gian chờ kết nối lại.' };
        case 'DRAW_AGREED':
          return { headline: 'Hòa cờ theo thỏa thuận', detail: 'Hai bên đã đồng ý bắt tay hòa.' };
        default:
          return { headline: `Quân ${wLabel} thắng`, detail: '' };
      }
    },
    ruleErrorTitle: (_code, fallback) => fallback ?? 'Nước đi không hợp lệ',
    online: {
      displayName: 'Tên hiển thị',
      namePlaceholder: 'Nhập tên kỳ thủ...',
      timeControl: 'Thời gian mỗi bên',
      minutes: (m) => `${m} phút`,
      sideRandom: 'Ngẫu nhiên',
      quickMatch: 'Ghép Trận Nhanh',
      searchingMatch: 'Đang tìm đối thủ...',
      cancelSearch: 'Hủy tìm',
      createRoom: 'Tạo Phòng Mới',
      joinRoom: 'Vào Phòng Bằng Mã',
      roomCodePlaceholder: 'Nhập mã 6 ký tự (VD: K7M9P2)',
      enterRoom: 'Vào Phòng',
      resumeActiveRoom: (code) => `Quay lại phòng ${code}`,
      waitingOpponent: 'Đang chờ đối thủ vào phòng...',
      shareCodeHint: 'Gửi mã phòng hoặc link mời cho bạn bè để bắt đầu ván cờ.',
      roomCodeLabel: 'MÃ PHÒNG',
      copyCode: 'Chép mã',
      copyLink: 'Chép link',
      copied: 'Đã chép!',
      leaveRoom: 'Rời phòng',
      connected: 'Trực tuyến',
      disconnected: 'Mất kết nối',
      reconnecting: 'Đang kết nối lại...',
      opponentDisconnectedCountdown: (sec) =>
        `Đối thủ đã thoát — tự xử thắng sau ${sec}s...`,
      offerDraw: 'Xin hòa',
      requestUndo: 'Xin đi lại',
      rematch: 'Tái Đấu',
      rematchSent: 'Đang chờ đối thủ đồng ý...',
      pendingDrawReceived: 'Đối thủ đề nghị hòa cờ',
      pendingUndoReceived: 'Đối thủ xin đi lại nước vừa rồi',
      pendingRematchReceived: 'Đối thủ mời tái đấu ván mới',
      pendingSent: (action) =>
        action === 'draw'
          ? 'Đã gửi lời xin hòa — đang chờ đối thủ...'
          : action === 'undo'
          ? 'Đã gửi yêu cầu đi lại — đang chờ đối thủ...'
          : 'Đã gửi lời mời tái đấu — đang chờ đối thủ...',
      accept: 'Đồng ý',
      decline: 'Từ chối',
      firebaseNotConfigured: 'Chưa cấu hình Firebase Realtime Database (.env.local). Xem hướng dẫn trong .env.example.',
      roomNotFound: 'Không tìm thấy phòng hoặc phòng đã hết hạn.',
      roomFull: 'Phòng đã đủ 2 người chơi.',
      spectatorMode: 'Chế độ khán giả',
      yourTurnBadge: 'Lượt của bạn',
      opponentTurnBadge: 'Lượt đối thủ',
    },
  },
  en: {
    brandTitle: 'XIANGQI ARENA',
    brandShort: 'XIANGQI',
    modeAi: 'Play vs AI',
    modePvp: 'Two Players',
    modeAivai: 'AI vs AI',
    modeOnline: 'Play Online',
    chooseModeHint: 'Choose a mode to set up the board',
    back: 'Back',
    opponent: 'Opponent',
    yourSide: 'Your Side',
    redAi: 'Red AI',
    blackAi: 'Black AI',
    pieceFace: 'Piece Style',
    hanziOnly: 'Hanzi',
    bilingualLabel: 'Hanzi + EN',
    startMatch: 'START MATCH',
    player1: 'Player 1',
    player2: 'Player 2',
    redFirst: 'Red · Moves First',
    blackSecond: 'Black · Moves Second',
    difficulty: {
      easy: { label: 'Novice', title: 'Novice' },
      normal: { label: 'Adept', title: 'Adept' },
      hard: { label: 'Master', title: 'Master' },
    },
    lobby: 'Lobby',
    toggleLabelTitle: 'Switch Piece Style (Hanzi / Bilingual)',
    toggleSoundTitle: 'Toggle Sound',
    toggleLangTitle: 'Switch Language (VI / EN)',
    toggleLegalMovesTitle: 'Toggle Legal Move Indicators',
    you: 'You',
    aiPrefix: 'AI',
    aiRed: 'Red AI',
    aiBlack: 'Black AI',
    redSide: 'Red',
    blackSide: 'Black',
    noCaptures: 'No captures',
    pause: 'Pause',
    resume: 'Resume',
    stepMove: 'Step',
    undoShort: 'Step Back',
    flipBoard: 'Flip',
    speed: 'Speed',
    speedSlow: 'Slow',
    speedNormal: 'Normal',
    speedFast: 'Fast',
    undo: 'Undo',
    hint: 'Hint',
    resign: 'Resign',
    moveLog: 'MOVE LOG',
    movesCount: (n) => `${n} MOVES`,
    noMovesYet: 'No moves played yet…',
    checkBanner: 'CHECK!',
    notYourTurnTitle: 'Not your turn',
    notYourTurnReason: (side) => `It is ${side === 'red' ? 'Red' : 'Black'}'s turn to move.`,
    illegalMoveFallbackTitle: 'Illegal Move',
    illegalMoveFallbackReason: 'This move violates Xiangqi rules.',
    victory: 'VICTORY',
    defeat: 'DEFEAT',
    draw: 'DRAW',
    sideWins: (side) => `${side === 'red' ? 'RED' : 'BLACK'} WINS`,
    movesStat: 'Moves',
    redStat: 'Red',
    blackStat: 'Black',
    toLobby: 'Lobby',
    newGame: 'New Game',
    inspectBoard: 'Inspect Board',
    resignHeadline: (w) => `${w === 'red' ? 'Red' : 'Black'} wins`,
    resignDetail: (l, m) => `${l === 'red' ? 'Red' : 'Black'} resigned after ${m} moves.`,
    endReasonText: (reason, winner) => {
      const wLabel = winner === 'red' ? 'Red' : 'Black';
      switch (reason) {
        case 'CHECKMATE':
          return { headline: `${wLabel} wins by Checkmate!`, detail: 'The opponent has no legal move to escape check.' };
        case 'STALEMATE':
          return { headline: `${wLabel} wins by Stalemate`, detail: 'The opponent has no legal moves remaining.' };
        case 'DRAW_REPETITION':
          return { headline: 'Draw by Threefold Repetition', detail: 'The exact same position occurred three times.' };
        case 'DRAW_60_MOVES':
          return { headline: 'Draw by 60-Move Rule', detail: '60 moves passed without any capture.' };
        case 'DRAW_INSUFFICIENT_MATERIAL':
          return { headline: 'Draw by Insufficient Material', detail: 'Neither side has enough material to force checkmate.' };
        case 'TIMEOUT':
          return { headline: `${wLabel} wins on time`, detail: 'Opponent ran out of time.' };
        case 'ABANDONED':
          return { headline: `${wLabel} wins (opponent left)`, detail: 'Opponent disconnected and did not return in time.' };
        case 'DRAW_AGREED':
          return { headline: 'Draw by Agreement', detail: 'Both players agreed to a draw.' };
        default:
          return { headline: `${wLabel} wins`, detail: '' };
      }
    },
    ruleErrorTitle: (code) => {
      switch (code) {
        case 'WRONG_TURN': return 'Not your turn';
        case 'CAPTURE_OWN_PIECE': return 'Cannot capture your own piece';
        case 'GENERAL_OUTSIDE_PALACE': return 'General cannot leave the Palace';
        case 'GENERAL_INVALID_STEP': return 'General moves 1 step orthogonally';
        case 'FLYING_GENERAL': return 'Generals cannot face each other directly';
        case 'ADVISOR_OUTSIDE_PALACE': return 'Advisor cannot leave the Palace';
        case 'ADVISOR_INVALID_STEP': return 'Advisor moves 1 step diagonally';
        case 'ELEPHANT_CROSS_RIVER': return 'Elephant cannot cross the River';
        case 'ELEPHANT_INVALID_STEP': return 'Elephant moves 2 steps diagonally';
        case 'ELEPHANT_BLOCKED_EYE': return 'Elephant eye is blocked';
        case 'HORSE_INVALID_STEP': return 'Invalid Horse move';
        case 'HORSE_HOBBLED': return 'Horse leg is blocked';
        case 'CHARIOT_NOT_STRAIGHT': return 'Chariot moves in straight lines';
        case 'CHARIOT_BLOCKED': return 'Chariot path is blocked';
        case 'CANNON_NOT_STRAIGHT': return 'Cannon moves in straight lines';
        case 'CANNON_MOVE_BLOCKED': return 'Cannon path is blocked';
        case 'CANNON_CAPTURE_NO_SCREEN': return 'Cannon needs a screen to capture';
        case 'CANNON_CAPTURE_TOO_MANY_SCREENS': return 'Cannon can only jump over 1 screen';
        case 'SOLDIER_BACKWARD': return 'Soldier cannot move backward';
        case 'SOLDIER_SIDEWAYS_BEFORE_RIVER': return 'Soldier cannot move sideways before crossing the River';
        case 'SOLDIER_INVALID_STEP': return 'Soldier moves 1 step at a time';
        case 'SELF_CHECK': return 'Cannot leave your General in check';
        case 'MUST_RESOLVE_CHECK': return 'You must resolve the check';
        default: return 'Illegal Move';
      }
    },
    online: {
      displayName: 'Display Name',
      namePlaceholder: 'Enter player name...',
      timeControl: 'Time Control',
      minutes: (m) => `${m} min`,
      sideRandom: 'Random',
      quickMatch: 'Quick Match',
      searchingMatch: 'Finding an opponent...',
      cancelSearch: 'Cancel',
      createRoom: 'Create Room',
      joinRoom: 'Join by Room Code',
      roomCodePlaceholder: '6-char code (e.g. K7M9P2)',
      enterRoom: 'Join',
      resumeActiveRoom: (code) => `Rejoin room ${code}`,
      waitingOpponent: 'Waiting for opponent to join...',
      shareCodeHint: 'Share the room code or invite link with your friend to begin.',
      roomCodeLabel: 'ROOM CODE',
      copyCode: 'Copy Code',
      copyLink: 'Copy Link',
      copied: 'Copied!',
      leaveRoom: 'Leave Room',
      connected: 'Online',
      disconnected: 'Offline',
      reconnecting: 'Reconnecting...',
      opponentDisconnectedCountdown: (sec) =>
        `Opponent disconnected — auto-win in ${sec}s...`,
      offerDraw: 'Draw',
      requestUndo: 'Undo',
      rematch: 'Rematch',
      rematchSent: 'Waiting for opponent...',
      pendingDrawReceived: 'Opponent offers a draw',
      pendingUndoReceived: 'Opponent requests to undo last move',
      pendingRematchReceived: 'Opponent wants a rematch',
      pendingSent: (action) =>
        action === 'draw'
          ? 'Draw offer sent — waiting for opponent...'
          : action === 'undo'
          ? 'Undo request sent — waiting for opponent...'
          : 'Rematch invite sent — waiting for opponent...',
      accept: 'Accept',
      decline: 'Decline',
      firebaseNotConfigured: 'Firebase Realtime Database is not configured (.env.local). See .env.example.',
      roomNotFound: 'Room not found or expired.',
      roomFull: 'This room is already full.',
      spectatorMode: 'Spectator',
      yourTurnBadge: 'Your turn',
      opponentTurnBadge: 'Opponent turn',
    },
  },
};
