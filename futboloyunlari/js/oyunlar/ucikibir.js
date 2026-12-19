/* 3-2-1 & 5-4-3-2-1 — Futbol Arenası modülü (klasik script, ilk açılışta yüklenir). */

    /* =========================================================================
       YAPILANDIRMA & UYGULAMA DURUMU
       ========================================================================= */
    // Futbol Arenası'na bağlı: oturum, API ve liderlik Arena'dan gelir (js/main.js → window.Arena)

    const STATE = {
      apiUrl: 'arena',
      authMode: 'login',
      user: { username: 'Misafir', tip: 'Misafir', isLoggedIn: false },
      mode: 'tekli',           // 'tekli' (3-2-1 vs Bot), 'coklu' (3-2-1 1v1), '54321'
      difficulty: 'Kolay',     // 'Kolay' | 'Orta' | 'Zor'
      pairType: 'club_club',   // 'club_club' | 'club_nation'
      league: 'ALL',           // 'ALL' | 'AVRUPA' | 'SUPER_LIG'
      players: [],
      clubIndex: new Map(),
      nationIndex: new Map(),
      allClubs: [],
      selectableEntities: [],
      superLigMajorClubs: [],
      europeMajorClubs: [],
      filteredPool: [],
      usedPlayerKeys: new Set(),
      score: 0,
      combo: 1,
      timeLeft: 30,
      maxTime: 30,
      timerInterval: null,
      botTimeout: null,
      gameEnded: false,
      botMatch: {
        round: 1,
        maxRounds: 3,
        botScore: 0,
        userLockedOut: false,
        botAttempted: false,
        roundResolved: false,
        history: []
      },
      commonPair: null,
      stages54321: [],
      currentStageIdx: 0,
      stageTransitioning: false,
      selectedSuggestion: null,
      selectedSingleTeam: null,
      room: {
        code: null,
        rol: null,
        maxRounds: 7,
        pollInterval: null,
        lastRoundStarted: 0,
        lastState: null,
        guessSubmittedThisRound: false
      },
      leaderboards: null
    };

    const SUPER_LIG_12 = [
      'Galatasaray', 'Fenerbahçe', 'Beşiktaş', 'Trabzonspor',
      'İstanbul Başakşehir', 'Konyaspor', 'Antalyaspor', 'Sivasspor',
      'Alanyaspor', 'Kasımpaşa', 'Göztepe', 'Altay'
    ];

    const EUROPE_TOP_50 = [
      'Manchester City', 'Manchester United', 'Liverpool', 'Arsenal', 'Chelsea',
      'Tottenham Hotspur', 'Newcastle United', 'Aston Villa', 'West Ham United',
      'Everton', 'Leicester City',
      'Real Madrid', 'Barcelona', 'Atlético Madrid', 'Sevilla', 'Valencia',
      'Villarreal', 'Real Sociedad', 'Athletic Bilbao', 'Real Betis',
      'Juventus', 'Inter', 'AC Milan', 'Napoli', 'AS Roma',
      'Lazio', 'Atalanta', 'Fiorentina',
      'Bayern Münih', 'Borussia Dortmund', 'Bayer Leverkusen', 'RB Leipzig',
      'Eintracht Frankfurt', 'Borussia Mönchengladbach', 'VfL Wolfsburg',
      'Paris Saint-Germain', 'Olympique Marseille', 'Olympique Lyon',
      'AS Monaco', 'LOSC Lille', 'OGC Nice',
      'Benfica', 'Porto', 'Sporting CP',
      'Ajax', 'PSV Eindhoven', 'Feyenoord',
      'Celtic', 'Rangers', 'Shakhtar Donetsk'
    ];

    const EASY_GIANT_CLUBS = new Set([
      'Galatasaray', 'Fenerbahçe', 'Beşiktaş', 'Trabzonspor',
      'Real Madrid', 'Barcelona', 'Atlético Madrid',
      'Manchester City', 'Manchester United', 'Liverpool', 'Arsenal', 'Chelsea', 'Tottenham Hotspur',
      'Juventus', 'Inter', 'AC Milan', 'Napoli', 'AS Roma',
      'Bayern Münih', 'Borussia Dortmund', 'Paris Saint-Germain', 'Ajax'
    ]);

    const EASY_MAJOR_NATIONS = new Set([
      'turkiye', 'brezilya', 'fransa', 'arjantin', 'ispanya',
      'almanya', 'ingiltere', 'italya', 'portekiz', 'hollanda', 'belcika'
    ]);

    const YOUTH_WHITELIST = new Set([
      'willem ii', 'willem ii tilburg', 'b sad',
      'atl. nacional', 'atl. tucumán', 'atl. tucuman', 'atl. rafaela'
    ]);

    const YOUTH_SUFFIX_REGEX = /\s+(?:U-?\d{2}|Yth\.?|Yt\.?|You\.?|Youth|Jugend|Jgd\.?|Altyap[ıi]|Reserves?|Res\.?|Amateurs?|Futuro|Castilla|Next\s*Gen|II|III|IV|[BC])$/i;
    const JONG_PREFIX_REGEX = /^Jong\s+/i;

    // Kurumsal kulüp unvanlarını temizleyen genel kalıplar
    const CORPORATE_SUFFIX_REGEX = /\s+(?:Jimnastik\s+Kul[üu]b[üu]|Spor\s+Kul[üu]b[üu]|Futbol\s+Kul[üu]b[üu]|Futbol\s+A\.?\s*[ŞS]\.?|Sportif\s+A\.?\s*[ŞS]\.?|A\.?\s*[ŞS]\.?|J\.?\s*K\.?|S\.?\s*K\.?|F\.?\s*K\.?|Club\s+de\s+F[úu]tbol|Futbol\s+Club|Football\s+Club|S\.?\s*A\.?\s*D\.?)$/i;
    const CORPORATE_PREFIX_REGEX = /^(?:Associazione\s+Calcio|Societ[àa]\s+Sportiva(?:\s+Calcio)?|Fu[ßs]ball-?Club|Sport-?Club|Verein\s+f[üu]r\s+Leibes[üu]bungen|Futebol\s+Clube(?:\s+do)?|Sport\s+Lisboa\s+e|Sporting\s+Clube\s+de)\s+/i;

    const CLUB_ALIAS_MAP = new Map([
      // Süper Lig & Türkiye Kulüpleri
      ['besiktas', 'Beşiktaş'], ['besiktas jk', 'Beşiktaş'], ['besiktas jimnastik kulubu', 'Beşiktaş'], ['besiktas a s', 'Beşiktaş'], ['besiktas futbol', 'Beşiktaş'],
      ['galatasaray', 'Galatasaray'], ['galatasaray sk', 'Galatasaray'], ['galatasaray spor kulubu', 'Galatasaray'], ['galatasaray a s', 'Galatasaray'],
      ['fenerbahce', 'Fenerbahçe'], ['fenerbahce sk', 'Fenerbahçe'], ['fenerbahce spor kulubu', 'Fenerbahçe'], ['fenerbahce a s', 'Fenerbahçe'],
      ['trabzonspor', 'Trabzonspor'], ['trabzonspor as', 'Trabzonspor'], ['trabzonspor kulubu', 'Trabzonspor'], ['trabzonspor sportif', 'Trabzonspor'],
      ['istanbul basaksehir', 'İstanbul Başakşehir'], ['istanbul basaksehir fk', 'İstanbul Başakşehir'], ['istanbul basaksehir futbol kulubu', 'İstanbul Başakşehir'], ['medipol basaksehir', 'İstanbul Başakşehir'], ['rams basaksehir', 'İstanbul Başakşehir'], ['basaksehir', 'İstanbul Başakşehir'],
      ['konyaspor', 'Konyaspor'], ['konyaspor kulubu', 'Konyaspor'], ['torku konyaspor', 'Konyaspor'], ['ittifak holding konyaspor', 'Konyaspor'], ['tumosan konyaspor', 'Konyaspor'],
      ['antalyaspor', 'Antalyaspor'], ['antalyaspor kulubu', 'Antalyaspor'], ['fraport tav antalyaspor', 'Antalyaspor'], ['bitexen antalyaspor', 'Antalyaspor'],
      ['sivasspor', 'Sivasspor'], ['sivasspor kulubu', 'Sivasspor'], ['demir grup sivasspor', 'Sivasspor'], ['ems yapi sivasspor', 'Sivasspor'], ['net global sivasspor', 'Sivasspor'],
      ['alanyaspor', 'Alanyaspor'], ['alanyaspor kulubu', 'Alanyaspor'], ['corendon alanyaspor', 'Alanyaspor'], ['aytemiz alanyaspor', 'Alanyaspor'],
      ['kasimpasa', 'Kasımpaşa'], ['kasimpasa sk', 'Kasımpaşa'], ['kasimpasa spor kulubu', 'Kasımpaşa'],
      ['goztepe', 'Göztepe'], ['goztepe sk', 'Göztepe'], ['goztepe spor kulubu', 'Göztepe'],
      ['altay', 'Altay'], ['altay sk', 'Altay'], ['altay spor kulubu', 'Altay'], ['altay izmir', 'Altay'],
      ['bursaspor', 'Bursaspor'], ['bursaspor kulubu', 'Bursaspor'],
      ['mke ankaragucu', 'MKE Ankaragücü'], ['ankaragucu', 'MKE Ankaragücü'],
      ['genclerbirligi', 'Gençlerbirliği'], ['genclerbirligi sk', 'Gençlerbirliği'], ['genclerbirligi spor kulubu', 'Gençlerbirliği'],
      ['caykur rizespor', 'Çaykur Rizespor'], ['rizespor', 'Çaykur Rizespor'],
      ['adana demirspor', 'Adana Demirspor'], ['adana demirspor kulubu', 'Adana Demirspor'],
      ['gaziantep fk', 'Gaziantep FK'], ['gaziantep futbol kulubu', 'Gaziantep FK'], ['gaziantepspor', 'Gaziantepspor'],
      ['hatayspor', 'Hatayspor'], ['atakas hatayspor', 'Hatayspor'],
      ['kayserispor', 'Kayserispor'], ['mondihome kayserispor', 'Kayserispor'], ['yukatel kayserispor', 'Kayserispor'],
      ['samsunspor', 'Samsunspor'], ['yilport samsunspor', 'Samsunspor'],

      // Avrupa Devleri
      ['manchester city', 'Manchester City'], ['manchester city fc', 'Manchester City'], ['man city', 'Manchester City'],
      ['manchester united', 'Manchester United'], ['manchester united fc', 'Manchester United'], ['man utd', 'Manchester United'],
      ['liverpool', 'Liverpool'], ['liverpool fc', 'Liverpool'],
      ['arsenal', 'Arsenal'], ['arsenal fc', 'Arsenal'],
      ['chelsea', 'Chelsea'], ['chelsea fc', 'Chelsea'],
      ['tottenham hotspur', 'Tottenham Hotspur'], ['tottenham', 'Tottenham Hotspur'], ['tottenham hotspur fc', 'Tottenham Hotspur'],
      ['newcastle united', 'Newcastle United'], ['newcastle', 'Newcastle United'], ['newcastle united fc', 'Newcastle United'],
      ['aston villa', 'Aston Villa'], ['aston villa fc', 'Aston Villa'],
      ['west ham united', 'West Ham United'], ['west ham', 'West Ham United'], ['west ham united fc', 'West Ham United'],
      ['everton', 'Everton'], ['everton fc', 'Everton'],
      ['leicester city', 'Leicester City'], ['leicester', 'Leicester City'], ['leicester city fc', 'Leicester City'],

      ['real madrid', 'Real Madrid'], ['real madrid cf', 'Real Madrid'], ['real madrid club de futbol', 'Real Madrid'],
      ['barcelona', 'Barcelona'], ['fc barcelona', 'Barcelona'], ['futbol club barcelona', 'Barcelona'],
      ['atletico madrid', 'Atlético Madrid'], ['atletico de madrid', 'Atlético Madrid'], ['club atletico de madrid', 'Atlético Madrid'],
      ['sevilla', 'Sevilla'], ['sevilla fc', 'Sevilla'], ['sevilla futbol club', 'Sevilla'],
      ['valencia', 'Valencia'], ['valencia cf', 'Valencia'], ['valencia club de futbol', 'Valencia'],
      ['villarreal', 'Villarreal'], ['villarreal cf', 'Villarreal'], ['villarreal club de futbol', 'Villarreal'],
      ['real sociedad', 'Real Sociedad'], ['real sociedad de futbol', 'Real Sociedad'],
      ['athletic bilbao', 'Athletic Bilbao'], ['athletic club', 'Athletic Bilbao'], ['athletic club de bilbao', 'Athletic Bilbao'],
      ['real betis', 'Real Betis'], ['real betis balompie', 'Real Betis'],

      ['juventus', 'Juventus'], ['juventus fc', 'Juventus'], ['juventus football club', 'Juventus'],
      ['inter', 'Inter'], ['inter milan', 'Inter'], ['fc internazionale', 'Inter'], ['internazionale', 'Inter'], ['fc internazionale milano', 'Inter'], ['football club internazionale milano', 'Inter'],
      ['ac milan', 'AC Milan'], ['milan', 'AC Milan'], ['associazione calcio milan', 'AC Milan'],
      ['napoli', 'Napoli'], ['ssc napoli', 'Napoli'], ['societa sportiva calcio napoli', 'Napoli'],
      ['as roma', 'AS Roma'], ['roma', 'AS Roma'], ['associazione sportiva roma', 'AS Roma'],
      ['lazio', 'Lazio'], ['ss lazio', 'Lazio'], ['societa sportiva lazio', 'Lazio'],
      ['atalanta', 'Atalanta'], ['atalanta bc', 'Atalanta'], ['atalanta bergamasca calcio', 'Atalanta'],
      ['fiorentina', 'Fiorentina'], ['acf fiorentina', 'Fiorentina'],

      ['bayern munih', 'Bayern Münih'], ['fc bayern munchen', 'Bayern Münih'], ['fc bayern munich', 'Bayern Münih'], ['bayern munich', 'Bayern Münih'], ['bayern munchen', 'Bayern Münih'], ['fussball club bayern munchen', 'Bayern Münih'],
      ['borussia dortmund', 'Borussia Dortmund'], ['bv 09 borussia dortmund', 'Borussia Dortmund'], ['ballspielverein borussia 09 dortmund', 'Borussia Dortmund'],
      ['bayer leverkusen', 'Bayer Leverkusen'], ['bayer 04 leverkusen', 'Bayer Leverkusen'],
      ['rb leipzig', 'RB Leipzig'], ['rasenballsport leipzig', 'RB Leipzig'],
      ['eintracht frankfurt', 'Eintracht Frankfurt'],
      ['borussia monchengladbach', 'Borussia Mönchengladbach'], ['borussia mgladbach', 'Borussia Mönchengladbach'], ['bor monchengladbach', 'Borussia Mönchengladbach'],
      ['vfl wolfsburg', 'VfL Wolfsburg'], ['wolfsburg', 'VfL Wolfsburg'],

      ['paris saint germain', 'Paris Saint-Germain'], ['psg', 'Paris Saint-Germain'], ['paris sg', 'Paris Saint-Germain'], ['paris saint germain fc', 'Paris Saint-Germain'], ['paris saint germain football club', 'Paris Saint-Germain'],
      ['olympique marseille', 'Olympique Marseille'], ['olympique de marseille', 'Olympique Marseille'], ['marseille', 'Olympique Marseille'],
      ['olympique lyon', 'Olympique Lyon'], ['olympique lyonnais', 'Olympique Lyon'], ['lyon', 'Olympique Lyon'],
      ['as monaco', 'AS Monaco'], ['monaco', 'AS Monaco'],
      ['losc lille', 'LOSC Lille'], ['lille', 'LOSC Lille'], ['lille osc', 'LOSC Lille'],
      ['ogc nice', 'OGC Nice'], ['nice', 'OGC Nice'],

      ['benfica', 'Benfica'], ['sl benfica', 'Benfica'], ['sport lisboa e benfica', 'Benfica'],
      ['porto', 'Porto'], ['fc porto', 'Porto'], ['futebol clube do porto', 'Porto'],
      ['sporting cp', 'Sporting CP'], ['sporting lisbon', 'Sporting CP'], ['sporting clube de portugal', 'Sporting CP'],
      ['ajax', 'Ajax'], ['afc ajax', 'Ajax'], ['ajax amsterdam', 'Ajax'], ['amsterdamsche football club ajax', 'Ajax'],
      ['psv eindhoven', 'PSV Eindhoven'], ['psv', 'PSV Eindhoven'],
      ['feyenoord', 'Feyenoord'], ['feyenoord rotterdam', 'Feyenoord'],
      ['celtic', 'Celtic'], ['celtic fc', 'Celtic'], ['the celtic football club', 'Celtic'],
      ['rangers', 'Rangers'], ['rangers fc', 'Rangers'],
      ['shakhtar donetsk', 'Shakhtar Donetsk'], ['fc shakhtar donetsk', 'Shakhtar Donetsk'], ['fk shakhtar donetsk', 'Shakhtar Donetsk']
    ]);

    const NATION_INFO = {
      'turkey': { country: 'Türkiye', demonym: 'Türk' },
      'turkiye': { country: 'Türkiye', demonym: 'Türk' },
      'italy': { country: 'İtalya', demonym: 'İtalyan' },
      'italya': { country: 'İtalya', demonym: 'İtalyan' },
      'france': { country: 'Fransa', demonym: 'Fransız' },
      'fransa': { country: 'Fransa', demonym: 'Fransız' },
      'germany': { country: 'Almanya', demonym: 'Alman' },
      'almanya': { country: 'Almanya', demonym: 'Alman' },
      'spain': { country: 'İspanya', demonym: 'İspanyol' },
      'ispanya': { country: 'İspanya', demonym: 'İspanyol' },
      'brazil': { country: 'Brezilya', demonym: 'Brezilyalı' },
      'brezilya': { country: 'Brezilya', demonym: 'Brezilyalı' },
      'argentina': { country: 'Arjantin', demonym: 'Arjantinli' },
      'arjantin': { country: 'Arjantin', demonym: 'Arjantinli' },
      'netherlands': { country: 'Hollanda', demonym: 'Hollandalı' },
      'hollanda': { country: 'Hollanda', demonym: 'Hollandalı' },
      'england': { country: 'İngiltere', demonym: 'İngiliz' },
      'ingiltere': { country: 'İngiltere', demonym: 'İngiliz' },
      'portugal': { country: 'Portekiz', demonym: 'Portekizli' },
      'portekiz': { country: 'Portekiz', demonym: 'Portekizli' },
      'belgium': { country: 'Belçika', demonym: 'Belçikalı' },
      'belcika': { country: 'Belçika', demonym: 'Belçikalı' },
      'croatia': { country: 'Hırvatistan', demonym: 'Hırvat' },
      'hirvatistan': { country: 'Hırvatistan', demonym: 'Hırvat' },
      'serbia': { country: 'Sırbistan', demonym: 'Sırp' },
      'sirbistan': { country: 'Sırbistan', demonym: 'Sırp' },
      'nigeria': { country: 'Nijerya', demonym: 'Nijeryalı' },
      'nijerya': { country: 'Nijerya', demonym: 'Nijeryalı' },
      'ivory coast': { country: 'Fildişi Sahili', demonym: 'Fildişili' },
      'cote d ivoire': { country: 'Fildişi Sahili', demonym: 'Fildişili' },
      'fildisi sahili': { country: 'Fildişi Sahili', demonym: 'Fildişili' },
      'senegal': { country: 'Senegal', demonym: 'Senegalli' },
      'cameroon': { country: 'Kamerun', demonym: 'Kamerunlu' },
      'kamerun': { country: 'Kamerun', demonym: 'Kamerunlu' },
      'ghana': { country: 'Gana', demonym: 'Ganalı' },
      'gana': { country: 'Gana', demonym: 'Ganalı' },
      'morocco': { country: 'Fas', demonym: 'Faslı' },
      'fas': { country: 'Fas', demonym: 'Faslı' },
      'algeria': { country: 'Cezayir', demonym: 'Cezayirli' },
      'cezayir': { country: 'Cezayir', demonym: 'Cezayirli' },
      'egypt': { country: 'Mısır', demonym: 'Mısırlı' },
      'misir': { country: 'Mısır', demonym: 'Mısırlı' },
      'uruguay': { country: 'Uruguay', demonym: 'Uruguaylı' },
      'colombia': { country: 'Kolombiya', demonym: 'Kolombiyalı' },
      'kolombiya': { country: 'Kolombiya', demonym: 'Kolombiyalı' },
      'chile': { country: 'Şili', demonym: 'Şilili' },
      'sili': { country: 'Şili', demonym: 'Şilili' },
      'mexico': { country: 'Meksika', demonym: 'Meksikalı' },
      'meksika': { country: 'Meksika', demonym: 'Meksikalı' },
      'united states': { country: 'ABD', demonym: 'ABD\'li' },
      'usa': { country: 'ABD', demonym: 'ABD\'li' },
      'japan': { country: 'Japonya', demonym: 'Japon' },
      'japonya': { country: 'Japonya', demonym: 'Japon' },
      'korea south': { country: 'Güney Kore', demonym: 'Güney Koreli' },
      'south korea': { country: 'Güney Kore', demonym: 'Güney Koreli' },
      'sweden': { country: 'İsveç', demonym: 'İsveçli' },
      'isvec': { country: 'İsveç', demonym: 'İsveçli' },
      'norway': { country: 'Norveç', demonym: 'Norveçli' },
      'norvec': { country: 'Norveç', demonym: 'Norveçli' },
      'denmark': { country: 'Danimarka', demonym: 'Danimarkalı' },
      'danimarka': { country: 'Danimarka', demonym: 'Danimarkalı' },
      'switzerland': { country: 'İsviçre', demonym: 'İsviçreli' },
      'isvicre': { country: 'İsviçre', demonym: 'İsviçreli' },
      'austria': { country: 'Avusturya', demonym: 'Avusturyalı' },
      'avusturya': { country: 'Avusturya', demonym: 'Avusturyalı' },
      'poland': { country: 'Polonya', demonym: 'Polonyalı' },
      'polonya': { country: 'Polonya', demonym: 'Polonyalı' },
      'czech republic': { country: 'Çekya', demonym: 'Çek' },
      'czechia': { country: 'Çekya', demonym: 'Çek' },
      'ukraine': { country: 'Ukrayna', demonym: 'Ukraynalı' },
      'ukrayna': { country: 'Ukrayna', demonym: 'Ukraynalı' },
      'russia': { country: 'Rusya', demonym: 'Rus' },
      'rusya': { country: 'Rusya', demonym: 'Rus' },
      'greece': { country: 'Yunanistan', demonym: 'Yunan' },
      'yunanistan': { country: 'Yunanistan', demonym: 'Yunan' },
      'scotland': { country: 'İskoçya', demonym: 'İskoç' },
      'iskocya': { country: 'İskoçya', demonym: 'İskoç' },
      'wales': { country: 'Galler', demonym: 'Galli' },
      'galler': { country: 'Galler', demonym: 'Galli' },
      'ireland': { country: 'İrlanda', demonym: 'İrlandalı' },
      'irlanda': { country: 'İrlanda', demonym: 'İrlandalı' },
      'bosnia and herzegovina': { country: 'Bosna-Hersek', demonym: 'Bosnalı' },
      'bosna hersek': { country: 'Bosna-Hersek', demonym: 'Bosnalı' },
      'montenegro': { country: 'Karadağ', demonym: 'Karadağlı' },
      'north macedonia': { country: 'Kuzey Makedonya', demonym: 'Makedon' },
      'albania': { country: 'Arnavutluk', demonym: 'Arnavut' },
      'kosovo': { country: 'Kosova', demonym: 'Kosovalı' },
      'romania': { country: 'Romanya', demonym: 'Rumen' },
      'bulgaria': { country: 'Bulgaristan', demonym: 'Bulgar' },
      'hungary': { country: 'Macaristan', demonym: 'Macar' },
      'slovakia': { country: 'Slovakya', demonym: 'Slovak' },
      'slovenia': { country: 'Slovenya', demonym: 'Sloven' }
    };

    const FALLBACK_PLAYERS = [
      { n: "Martin Ødegaard", m: "Norway", c: ["Strømsgodset", "Real Madrid", "Heerenveen", "Vitesse", "Real Sociedad", "Arsenal"], s: 1, l: ["La Liga", "Premier League"] },
      { n: "Alexander Sørloth", m: "Norway", c: ["Rosenborg", "Midtjylland", "Crystal Palace", "Trabzonspor", "RB Leipzig", "Real Sociedad", "Villarreal", "Atlético Madrid"], s: 1, l: ["Premier League", "Bundesliga", "La Liga", "Trendyol Süper Lig"] },
      { n: "Hakan Şükür", m: "Turkey", c: ["Sakaryaspor", "Bursaspor", "Galatasaray", "Torino", "Inter", "Parma"], s: 1, l: ["Serie A", "Trendyol Süper Lig"] },
      { n: "Alex de Souza", m: "Brazil", c: ["Coritiba", "Palmeiras", "Flamengo", "Cruzeiro", "Parma", "Fenerbahçe"], s: 1, l: ["Serie A", "Trendyol Süper Lig"] },
      { n: "Mesut Özil", m: "Germany", c: ["Schalke 04", "Werder Bremen", "Real Madrid", "Arsenal", "Fenerbahçe", "İstanbul Başakşehir"], s: 1, l: ["Bundesliga", "La Liga", "Premier League", "Trendyol Süper Lig"] },
      { n: "Hakan Çalhanoğlu", m: "Turkey", c: ["Karlsruher SC", "Hamburger SV", "Bayer Leverkusen", "AC Milan", "Inter"], s: 1, l: ["Bundesliga", "Serie A"] },
      { n: "Arda Turan", m: "Turkey", c: ["Galatasaray", "Manisaspor", "Atlético Madrid", "Barcelona", "İstanbul Başakşehir"], s: 1, l: ["La Liga", "Trendyol Süper Lig"] },
      { n: "İlkay Gündoğan", m: "Germany", c: ["Nürnberg", "Borussia Dortmund", "Manchester City", "Barcelona", "Galatasaray"], s: 1, l: ["Bundesliga", "La Liga", "Premier League", "Trendyol Süper Lig"] },
      { n: "Leroy Sané", m: "Germany", c: ["Schalke 04", "Manchester City", "Bayern Münih", "Galatasaray"], s: 1, l: ["Bundesliga", "Premier League", "Trendyol Süper Lig"] },
      { n: "Victor Osimhen", m: "Nigeria", c: ["VfL Wolfsburg", "Charleroi", "LOSC Lille", "Napoli", "Galatasaray"], s: 1, l: ["Bundesliga", "Serie A", "Trendyol Süper Lig"] },
      { n: "Mauro Icardi", m: "Argentina", c: ["Sampdoria", "Inter", "Paris Saint-Germain", "Galatasaray"], s: 1, l: ["Serie A", "Trendyol Süper Lig"] },
      { n: "Edin Džeko", m: "Bosnia and Herzegovina", c: ["VfL Wolfsburg", "Manchester City", "AS Roma", "Inter", "Fenerbahçe", "Fiorentina"], s: 1, l: ["Bundesliga", "Premier League", "Serie A", "Trendyol Süper Lig"] },
      { n: "Wesley Sneijder", m: "Netherlands", c: ["Ajax", "Real Madrid", "Inter", "Galatasaray", "OGC Nice"], s: 1, l: ["La Liga", "Serie A", "Trendyol Süper Lig"] },
      { n: "Didier Drogba", m: "Ivory Coast", c: ["Olympique Marseille", "Chelsea", "Galatasaray"], s: 1, l: ["Premier League", "Trendyol Süper Lig"] },
      { n: "Samuel Eto'o", m: "Cameroon", c: ["Real Madrid", "Mallorca", "Barcelona", "Inter", "Chelsea", "Everton", "Sampdoria", "Antalyaspor", "Konyaspor"], s: 1, l: ["La Liga", "Premier League", "Serie A", "Trendyol Süper Lig"] },
      { n: "Roberto Carlos", m: "Brazil", c: ["Palmeiras", "Inter", "Real Madrid", "Fenerbahçe"], s: 1, l: ["La Liga", "Serie A", "Trendyol Süper Lig"] },
      { n: "Nicolas Anelka", m: "France", c: ["Paris Saint-Germain", "Arsenal", "Real Madrid", "Liverpool", "Manchester City", "Fenerbahçe", "Bolton Wanderers", "Chelsea", "Juventus"], s: 1, l: ["La Liga", "Premier League", "Serie A", "Trendyol Süper Lig"] }
    ];

    /* =========================================================================
       BAŞLANGIÇ & METİN / KULÜP NORMALİZASYONU
       ========================================================================= */
    (async () => {
      restoreSession();
      Arena.oturumDinle(restoreSession);
      setupPlayerAutocomplete();
      setupSingleTeamAutocomplete();
      setupRoomClubAutocomplete();
      await initDatabase();
    })();

    function restoreSession() {
      const o = Arena.oturum();
      STATE.user = o
        ? { username: o.kullanici, tip: o.tip, isLoggedIn: true }
        : { username: 'Misafir', tip: 'Misafir', isLoggedIn: false };
    }

    function u321KullaniciUI() { /* üst çubuk Arena'da */ }

    /**
     * Unicode NFD'nin parçalamadığı Ø, Æ, Œ, ß, Ł, Đ, Þ harflerini,
     * Türkçe karakterleri ve noktalama işaretlerini tekilleştirir.
     */
    function normalizeText(str) {
      return String(str || '')
        .replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '')
        .toLowerCase()
        .replace(/[øǿ]/g, 'o')
        .replace(/[æǽ]/g, 'ae')
        .replace(/œ/g, 'oe')
        .replace(/[ßẞ]/g, 'ss')
        .replace(/ł/g, 'l')
        .replace(/[đð]/g, 'd')
        .replace(/þ/g, 'th')
        .replace(/ğ/g, 'g')
        .replace(/ü/g, 'u')
        .replace(/ş/g, 's')
        .replace(/ı/g, 'i')
        .replace(/ö/g, 'o')
        .replace(/ç/g, 'c')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/['’`]/g, '')
        .replace(/[-./]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    // Kjær -> kjaer yanında 'kjar' yazımlarını da yakalamak için ikincil anahtar
    function normalizeLoose(str) {
      return normalizeText(str).replace(/ae/g, 'a').replace(/oe/g, 'o');
    }

    function levenshteinDistance(a, b) {
      if (a === b) return 0;
      if (!a.length) return b.length;
      if (!b.length) return a.length;
      if (Math.abs(a.length - b.length) > 3) return 99;

      const dp = Array.from({ length: a.length + 1 }, (_, i) => i);
      for (let j = 1; j <= b.length; j++) {
        let prev = dp[0];
        dp[0] = j;
        for (let i = 1; i <= a.length; i++) {
          const temp = dp[i];
          const cost = a[i - 1] === b[j - 1] ? 0 : 1;
          dp[i] = Math.min(dp[i] + 1, dp[i - 1] + 1, prev + cost);
          prev = temp;
        }
      }
      return dp[a.length];
    }

    function getNationMeta(rawNation) {
      const norm = normalizeText(rawNation);
      if (NATION_INFO[norm]) {
        return {
          key: normalizeText(NATION_INFO[norm].country),
          country: NATION_INFO[norm].country,
          demonym: NATION_INFO[norm].demonym
        };
      }
      const clean = String(rawNation || 'Bilinmiyor').trim();
      return {
        key: norm,
        country: clean,
        demonym: `${clean} uyruklu`
      };
    }

    function resolveParentClub(rawClub) {
      let c = String(rawClub || '')
        .replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '')
        .replace(/\s*\(\s*-\s*\d{4}\s*\)\s*$/, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!c) return '';

      // 1. Önce doğrudan alias kontrolü
      const initialNorm = normalizeText(c);
      if (CLUB_ALIAS_MAP.has(initialNorm)) {
        return CLUB_ALIAS_MAP.get(initialNorm);
      }

      // 2. U21 / B Takımı / Jong / Rezerv temizliği
      if (!YOUTH_WHITELIST.has(c.toLowerCase())) {
        if (JONG_PREFIX_REGEX.test(c)) {
          c = c.replace(JONG_PREFIX_REGEX, '').trim();
        }
        let prev;
        do {
          prev = c;
          if (!YOUTH_WHITELIST.has(c.toLowerCase())) {
            c = c.replace(YOUTH_SUFFIX_REGEX, '').trim();
          }
        } while (c !== prev && c.length > 2);
      }

      // 3. Genel kurumsal unvan temizliği (Jimnastik Kulübü, Spor Kulübü, Futbol Kulübü, A.Ş., FC vb.)
      let stripped = c
        .replace(CORPORATE_PREFIX_REGEX, '')
        .replace(CORPORATE_SUFFIX_REGEX, '')
        .replace(/\s+/g, ' ')
        .trim();

      const normClean = normalizeText(c);
      if (CLUB_ALIAS_MAP.has(normClean)) {
        return CLUB_ALIAS_MAP.get(normClean);
      }

      const normStripped = normalizeText(stripped);
      if (CLUB_ALIAS_MAP.has(normStripped)) {
        return CLUB_ALIAS_MAP.get(normStripped);
      }

      return stripped.length >= 2 ? stripped : c;
    }

    function getClubCoreKey(clubName) {
      const norm = normalizeText(clubName)
        .replace(/\b(?:jimnastik kulubu|spor kulubu|futbol kulubu|football club|futbol club|club de futbol|jk|sk|fk|fc|cf|sad|as)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return norm || normalizeText(clubName);
    }

    async function fetchJsonFirstAvailable(urls) {
      for (const u of urls) {
        try {
          const res = await fetch(u, { cache: 'default' });
          if (res.ok) return await res.json();
        } catch (e) {}
      }
      return null;
    }

    async function initDatabase() {
      const statusText = document.getElementById('dbStatusText');
      const countBadge = document.getElementById('dbCountBadge');
      const spinner = document.getElementById('dbSpinner');

      const [efsData, plyData, guncelData] = await Promise.all([
        fetchJsonFirstAvailable(['veri/efsaneler.json']),
        fetchJsonFirstAvailable(['veri/players.json']),
        fetchJsonFirstAvailable(['veri/guncel.json'])
      ]);

      const mergedMap = new Map();
      const canonicalClubByCore = new Map();

      // Bilinen büyük kulüpleri önceden kanonik isimle kaydet
      for (const c of [...SUPER_LIG_12, ...EUROPE_TOP_50]) {
        canonicalClubByCore.set(getClubCoreKey(c), c);
      }

      function unifyClubName(parentClub) {
        const core = getClubCoreKey(parentClub);
        if (!core) return '';
        if (canonicalClubByCore.has(core)) {
          const existing = canonicalClubByCore.get(core);
          // Daha kısa/temiz resmi ismi koru (örn. "Beşiktaş" > "Beşiktaş Jimnastik Kulübü")
          if (parentClub.length < existing.length && !SUPER_LIG_12.includes(existing) && !EUROPE_TOP_50.includes(existing)) {
            canonicalClubByCore.set(core, parentClub);
            return parentClub;
          }
          return existing;
        }
        canonicalClubByCore.set(core, parentClub);
        return parentClub;
      }

      function ingestList(list, sourceType) {
        if (!Array.isArray(list)) return;
        for (const item of list) {
          const name = String(item.n || item.name || item.isim || '').replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '').trim();
          let rawClubs = item.c || item.clubs || item.takimlar || [];
          if (typeof rawClubs === 'string') rawClubs = [rawClubs];
          if (item.club && Array.isArray(rawClubs) && !rawClubs.includes(item.club)) rawClubs = [...rawClubs, item.club];
          if (item.takim && Array.isArray(rawClubs) && !rawClubs.includes(item.takim)) rawClubs = [...rawClubs, item.takim];
          if (!name || !Array.isArray(rawClubs)) continue;

          const clubs = [];
          for (const rc of rawClubs) {
            const parent = resolveParentClub(rc);
            const unified = unifyClubName(parent);
            if (unified && !clubs.includes(unified)) clubs.push(unified);
          }
          if (clubs.length === 0) continue;

          const rawNation = String(item.m || item.nation || item.uyruk || item.nationality || 'Unknown').trim();
          const nationMeta = getNationMeta(rawNation);
          const star = Boolean(sourceType === 'efsaneler' || item.s === 1 || item.star);
          let leagues = Array.isArray(item.l) ? item.l : (item.league || item.lig ? [item.league || item.lig] : []);
          leagues = leagues.filter(Boolean);

          const normName = normalizeText(name);
          const key = `${normName}|${nationMeta.key}`;

          if (mergedMap.has(key)) {
            const existing = mergedMap.get(key);
            for (const c of clubs) {
              if (!existing.c.includes(c)) existing.c.push(c);
            }
            if (star) existing.s = 1;
            for (const lg of leagues) {
              if (!existing.l.includes(lg)) existing.l.push(lg);
            }
          } else {
            mergedMap.set(key, {
              id: mergedMap.size + 1,
              n: name,
              norm: normName,
              loose: normalizeLoose(name),
              tokens: normName.split(' '),
              m: nationMeta.country,
              mKey: nationMeta.key,
              mDemonym: nationMeta.demonym,
              c: clubs,
              s: star ? 1 : 0,
              l: [...leagues]
            });
          }
        }
      }

      ingestList(efsData, 'efsaneler');
      ingestList(plyData, 'players');
      ingestList(guncelData, 'guncel');

      if (mergedMap.size === 0) {
        ingestList(FALLBACK_PLAYERS, 'efsaneler');
      }

      STATE.players = Array.from(mergedMap.values());

      const cIdx = new Map();
      const nIdx = new Map();

      for (const p of STATE.players) {
        if (p.mKey && p.mKey !== 'unknown') {
          if (!nIdx.has(p.mKey)) {
            nIdx.set(p.mKey, { key: p.mKey, country: p.m, demonym: p.mDemonym, players: [] });
          }
          nIdx.get(p.mKey).players.push(p);
        }

        for (const club of p.c) {
          if (!cIdx.has(club)) {
            cIdx.set(club, []);
          }
          cIdx.get(club).push(p);
        }
      }

      STATE.clubIndex = cIdx;
      STATE.nationIndex = nIdx;

      STATE.allClubs = Array.from(cIdx.entries())
        .filter(([_, list]) => list.length >= 2)
        .sort((a, b) => b[1].length - a[1].length)
        .map(([club]) => club);

      STATE.superLigMajorClubs = SUPER_LIG_12.filter(c => (cIdx.get(c) || []).length >= 2);
      STATE.europeMajorClubs = EUROPE_TOP_50.filter(c => (cIdx.get(c) || []).length >= 2);

      const clubEntities = STATE.allClubs.map(club => ({
        kind: 'club',
        key: normalizeText(club),
        label: club,
        sub: 'Kulüp'
      }));
      const nationEntities = Array.from(nIdx.values())
        .filter(n => n.players.length >= 2)
        .sort((a, b) => b.players.length - a.players.length)
        .map(n => ({
          kind: 'nation',
          key: n.key,
          label: n.country,
          demonym: n.demonym,
          sub: 'Milli Takım'
        }));
      STATE.selectableEntities = [...clubEntities, ...nationEntities];

      const loadedParts = [
        efsData ? 'Efsaneler' : null,
        plyData ? 'Players' : null,
        guncelData ? 'Güncel' : null
      ].filter(Boolean);

      spinner.style.display = 'none';
      statusText.textContent = loadedParts.length
        ? `Veritabanı hazır (${loadedParts.join(' + ')})`
        : 'Yerel örnek veritabanı yüklendi';
      countBadge.textContent = `${STATE.players.length.toLocaleString('tr-TR')} Oyuncu`;
    }

    function getActiveMajorClubs() {
      if (STATE.league === 'SUPER_LIG') {
        return STATE.superLigMajorClubs.length ? STATE.superLigMajorClubs : SUPER_LIG_12;
      }
      if (STATE.league === 'AVRUPA') {
        return STATE.europeMajorClubs.length ? STATE.europeMajorClubs : EUROPE_TOP_50;
      }
      const combined = [...STATE.europeMajorClubs, ...STATE.superLigMajorClubs];
      return combined.length ? combined : [...EUROPE_TOP_50, ...SUPER_LIG_12];
    }

    /* =========================================================================
       BACKEND API YARDIMCILARI
       ========================================================================= */
    async function apiGet(params) {
      return Arena.eskiBicim(await Arena.ham('GET', params));
    }

    async function apiPost(payload) {
      return Arena.eskiBicim(await Arena.ham('POST', payload));
    }

    /* =========================================================================
       EKRAN GEÇİŞLERİ & LOBİ SEÇİMLERİ
       ========================================================================= */
    function switchScreen(screenId) {
      document.querySelectorAll('#oyun-321 .screen').forEach(s => s.classList.remove('active'));
      document.getElementById(screenId).classList.add('active');
      document.getElementById('oyun-321').classList.toggle('fullscreen-game', screenId === 'gameScreen');
    }

    function selectMode(mode, el) {
      STATE.mode = mode;
      document.querySelectorAll('#oyun-321 .mode-card[data-mode]').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');

      const isMulti = mode === 'coklu';
      document.getElementById('singleSettingsCard').style.display = isMulti ? 'none' : 'block';
      document.getElementById('multiSettingsCard').style.display = isMulti ? 'block' : 'none';
      document.getElementById('startGameBtn').style.display = isMulti ? 'none' : 'inline-flex';
      document.getElementById('pairTypeGroup').style.display = mode === 'tekli' ? 'flex' : 'none';

      const diffLabel = document.getElementById('difficultyGroupLabel');
      const diffBtns = document.querySelectorAll('#difficultyPills .pill');
      if (mode === 'tekli') {
        diffLabel.textContent = 'Bot Zorluk Seviyesi';
        diffBtns[0].textContent = 'Kolay Bot';
        diffBtns[1].textContent = 'Orta Bot';
        diffBtns[2].textContent = 'Zor Bot';
      } else {
        diffLabel.textContent = 'Zorluk Seviyesi';
        diffBtns[0].textContent = 'Kolay (Efsaneler & Yıldızlar)';
        diffBtns[1].textContent = 'Orta (5 Büyük Lig + Süper Lig)';
        diffBtns[2].textContent = 'Zor (Tüm Havuz)';
      }
    }

    function selectPill(group, value, el) {
      STATE[group] = value;
      el.parentElement.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
      el.classList.add('active');
    }

    function selectMultiRounds(count, el) {
      STATE.room.maxRounds = Number(count) || 7;
      el.parentElement.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
      el.classList.add('active');
    }

    function showToast(msg) {
      const t = document.getElementById('toast');
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(t._timer);
      t._timer = setTimeout(() => t.classList.remove('show'), 3000);
    }

    function setTopEndButtonState(ended) {
      const btn = document.getElementById('endGameTopBtn');
      if (ended) {
        btn.className = 'btn btn-secondary btn-sm';
        btn.textContent = '🏠 Ana Menüye Dön';
      } else {
        btn.className = 'btn btn-danger btn-sm';
        btn.textContent = '🏁 Oyunu Bitir';
      }
    }

    function clearAllGameTimers() {
      clearInterval(STATE.timerInterval);
      clearTimeout(STATE.botTimeout);
      STATE.timerInterval = null;
      STATE.botTimeout = null;
    }

    /* =========================================================================
       GİRİŞ & KAYIT OL
       ========================================================================= */
    /* =========================================================================
       OYUN BAŞLATMA & ÇİFT TIKLAMALI OYUNU BİTİR AKIŞI
       ========================================================================= */
    function buildQuestionSeedPool() {
      const majorSet = new Set(getActiveMajorClubs());
      let pool = STATE.players.filter(p => p.c.some(c => majorSet.has(c)));

      if (STATE.difficulty === 'Kolay') {
        const stars = pool.filter(p => p.s === 1);
        if (stars.length >= 8) pool = stars;
      } else if (STATE.difficulty === 'Orta') {
        const mid = pool.filter(p => p.s === 1 || (Array.isArray(p.l) && p.l.length > 0));
        if (mid.length >= 10) pool = mid;
      }

      return pool.length ? pool : STATE.players;
    }

    function startSelectedGame() {
      if (STATE.players.length === 0) {
        showToast('Oyuncu veritabanı henüz yüklenmedi.');
        return;
      }

      clearAllGameTimers();
      STATE.filteredPool = buildQuestionSeedPool();
      STATE.usedPlayerKeys.clear();
      STATE.score = 0;
      STATE.combo = 1;
      STATE.gameEnded = false;
      STATE.commonPair = null;

      setTopEndButtonState(false);

      document.getElementById('duelLiveBanner').style.display = 'none';
      document.getElementById('duelRoundResultBox').style.display = 'none';
      document.getElementById('botThinkingStatus').style.display = 'none';
      document.getElementById('summaryPanel').style.display = 'none';
      document.getElementById('singleTeamPickCard').style.display = 'none';
      document.getElementById('commonPlayerContainer').style.display = 'none';
      document.getElementById('sequential54321Container').style.display = 'none';
      document.getElementById('guessBoxContainer').style.display = 'none';

      switchScreen('gameScreen');

      if (STATE.mode === 'tekli') {
        STATE.botMatch = {
          round: 1,
          maxRounds: 3,
          botScore: 0,
          userLockedOut: false,
          botAttempted: false,
          roundResolved: false,
          history: []
        };
        document.getElementById('timerLabel').textContent = 'Süre';
        document.getElementById('scoreLabel').textContent = 'Sen';
        document.getElementById('thirdStatLabel').textContent = 'Round';
        document.getElementById('duelLiveBanner').style.display = 'flex';
        document.getElementById('duelSideALabel').textContent = `${STATE.user.username}:`;
        document.getElementById('duelSideBLabel').textContent = `${STATE.difficulty} Bot:`;
        updateBotBannerHUD();
        openSingleTeamPicker();
      } else if (STATE.mode === '54321') {
        document.getElementById('timerLabel').textContent = 'Aşama Süresi';
        document.getElementById('scoreLabel').textContent = 'Puan';
        document.getElementById('thirdStatLabel').textContent = 'Aşama';
        init54321Stages();
      }
    }

    async function handleEndGameButtonClick() {
      if (STATE.gameEnded) {
        returnToMainMenu();
        return;
      }

      clearAllGameTimers();
      clearInterval(STATE.room.pollInterval);

      if (STATE.mode === '54321') {
        await finish54321AllStages('🏁 Oyun Bitirildi — 5-4-3-2-1 Cevap Özeti');
        return;
      }

      STATE.gameEnded = true;
      setTopEndButtonState(true);

      document.getElementById('singleTeamPickCard').style.display = 'none';
      document.getElementById('commonPlayerContainer').style.display = 'none';
      document.getElementById('guessBoxContainer').style.display = 'none';
      document.getElementById('botThinkingStatus').style.display = 'none';

      const summaryPanel = document.getElementById('summaryPanel');
      const body = document.getElementById('summaryBody');

      if (STATE.mode === 'tekli') {
        const bScore = STATE.botMatch.botScore;
        document.getElementById('summaryTitle').textContent = '🏁 Oyun Bitirildi — 3-2-1 Bot Maçı';
        document.getElementById('summaryScoreBadge').textContent = `Sen: ${STATE.score} | ${STATE.difficulty} Bot: ${bScore}`;

        const items = [...STATE.botMatch.history];
        if (STATE.commonPair && !STATE.botMatch.roundResolved) {
          const examples = STATE.commonPair.solutions.slice(0, 8).map(p => p.n).join(', ');
          items.push(`
            <div class="summary-item">
              <strong>Round ${STATE.botMatch.round}: ${STATE.commonPair.userEntity.label} + ${STATE.commonPair.aiEntity.label}</strong><br>
              <span style="color: var(--muted);">Örnek Ortak Futbolcular:</span> ${examples}
            </div>
          `);
        }
        body.innerHTML = items.length
          ? items.join('')
          : `<div class="summary-item">Maç tamamlanmadan sonlandırıldı. Ana menüye dönmek için tekrar tıklayın.</div>`;
        summaryPanel.style.display = 'flex';
        await saveSinglePlayerScore();
        return;
      }

      if (STATE.mode === 'coklu') {
        if (STATE.apiUrl && STATE.room.code) {
          try {
            await apiPost({
              action: 'odadanCik',
              odaKodu: STATE.room.code,
              kullanici: STATE.user.username
            });
          } catch (e) {}
        }
        STATE.room.code = null;
        document.getElementById('summaryTitle').textContent = '🏁 1v1 Düello Bitirildi';
        document.getElementById('summaryScoreBadge').textContent = `Puanın: ${STATE.score}`;
        body.innerHTML = `<div class="summary-item">1v1 odadan ayrıldınız. Ana menüye dönmek için tekrar tıklayın.</div>`;
        summaryPanel.style.display = 'flex';
      }
    }

    function returnToMainMenu() {
      clearAllGameTimers();
      clearInterval(STATE.room.pollInterval);
      STATE.room.code = null;
      STATE.gameEnded = false;
      setTopEndButtonState(false);
      switchScreen('lobbyScreen');
    }

    /* =========================================================================
       MOD 1: 3-2-1 TEKLİ vs BOT
       ========================================================================= */
    function updateBotBannerHUD() {
      const m = STATE.botMatch;
      document.getElementById('duelHostInfo').textContent = `${STATE.score} Puan`;
      document.getElementById('duelGuestInfo').textContent = `${m.botScore} Puan`;
      document.getElementById('duelRoundInfo').textContent = `Round ${m.round} / ${m.maxRounds}`;
    }

    function openSingleTeamPicker() {
      clearAllGameTimers();
      STATE.selectedSingleTeam = null;
      STATE.commonPair = null;
      STATE.botMatch.userLockedOut = false;
      STATE.botMatch.botAttempted = false;
      STATE.botMatch.roundResolved = false;

      STATE.maxTime = 30;
      STATE.timeLeft = 30;
      updateGameHUD();
      updateBotBannerHUD();

      document.getElementById('commonPlayerContainer').style.display = 'none';
      document.getElementById('guessBoxContainer').style.display = 'none';
      document.getElementById('botThinkingStatus').style.display = 'none';
      document.getElementById('duelRoundResultBox').style.display = 'none';
      document.getElementById('singleTeamPickCard').style.display = 'flex';

      const isClubClub = STATE.pairType === 'club_club';
      document.getElementById('singlePickBadge').textContent =
        `Round ${STATE.botMatch.round} / ${STATE.botMatch.maxRounds} • ${isClubClub ? 'Kulüp + Kulüp' : 'Kulüp + Milli Takım'}`;
      document.getElementById('singlePickTitle').textContent =
        isClubClub ? 'Bir Kulüp Takımı Seç' : 'Kulüp veya Milli Takım Seç';
      document.getElementById('singlePickDesc').textContent = isClubClub
        ? `En az 2 harf yazarak bir kulüp seç. ${STATE.difficulty} Bot da kendi kulübünü açacak ve ortak futbolcuyu ilk bulan roundu kazanacak!`
        : `Kulüp seçersen ${STATE.difficulty} Bot milli takım açar; milli takım seçersen Bot kulüp açar!`;

      const inp = document.getElementById('singleUserTeamInput');
      inp.placeholder = isClubClub
        ? 'Örn: Galatasaray, Arsenal, Real Madrid...'
        : 'Örn: Galatasaray veya Brezilya, Fransa...';
      inp.value = '';
      setTimeout(() => inp.focus(), 80);
    }

    function selectBotOpponentEntity(userEntity) {
      const majorClubSet = new Set(getActiveMajorClubs());
      const requiredKind = STATE.pairType === 'club_club'
        ? 'club'
        : (userEntity.kind === 'club' ? 'nation' : 'club');

      const candidates = [];

      if (requiredKind === 'club') {
        const basePlayers = userEntity.kind === 'club'
          ? (STATE.clubIndex.get(userEntity.label) || [])
          : (STATE.nationIndex.get(userEntity.key)?.players || []);

        const clubMap = new Map();
        for (const p of basePlayers) {
          const pKey = `${p.norm}|${p.mKey}`;
          if (STATE.usedPlayerKeys.has(pKey)) continue;
          for (const c of p.c) {
            if (userEntity.kind === 'club' && c === userEntity.label) continue;
            if (!clubMap.has(c)) clubMap.set(c, []);
            clubMap.get(c).push(p);
          }
        }

        for (const [clubName, sols] of clubMap.entries()) {
          if (sols.length === 0) continue;
          const starCount = sols.filter(p => p.s === 1).length;
          const isMajor = majorClubSet.has(clubName);
          const isEasyGiant = EASY_GIANT_CLUBS.has(clubName);
          candidates.push({
            kind: 'club',
            label: clubName,
            solutions: sols,
            solCount: sols.length,
            starCount,
            isMajor,
            isEasyGiant
          });
        }
      } else {
        const basePlayers = STATE.clubIndex.get(userEntity.label) || [];
        const nationMap = new Map();
        for (const p of basePlayers) {
          const pKey = `${p.norm}|${p.mKey}`;
          if (STATE.usedPlayerKeys.has(pKey)) continue;
          if (!p.mKey || p.mKey === 'unknown') continue;
          if (!nationMap.has(p.mKey)) {
            nationMap.set(p.mKey, { key: p.mKey, label: p.m, sols: [] });
          }
          nationMap.get(p.mKey).sols.push(p);
        }

        for (const nat of nationMap.values()) {
          if (nat.sols.length === 0) continue;
          const starCount = nat.sols.filter(p => p.s === 1).length;
          const isMajor = EASY_MAJOR_NATIONS.has(nat.key);
          candidates.push({
            kind: 'nation',
            key: nat.key,
            label: nat.label,
            solutions: nat.sols,
            solCount: nat.sols.length,
            starCount,
            isMajor,
            isEasyGiant: isMajor
          });
        }
      }

      if (candidates.length === 0) return null;

      let pool = candidates;

      if (STATE.difficulty === 'Kolay') {
        const easyPool = candidates.filter(c => c.isEasyGiant && c.solCount >= 3);
        const majorPool = candidates.filter(c => c.isMajor && c.solCount >= 2);
        pool = easyPool.length ? easyPool : (majorPool.length ? majorPool : candidates);
        pool.sort((a, b) => (b.starCount * 3 + b.solCount) - (a.starCount * 3 + a.solCount));
        const topSlice = pool.slice(0, Math.min(5, pool.length));
        return topSlice[Math.floor(Math.random() * topSlice.length)];
      }

      if (STATE.difficulty === 'Orta') {
        const midPool = candidates.filter(c => c.isMajor && c.solCount >= 2);
        pool = midPool.length ? midPool : candidates.filter(c => c.isMajor);
        if (!pool.length) pool = candidates;
        return pool[Math.floor(Math.random() * pool.length)];
      }

      const hardPool = candidates.filter(c => (c.isMajor || c.solCount >= 2) && c.solCount >= 1 && c.solCount <= 5);
      pool = hardPool.length ? hardPool : candidates;
      pool.sort((a, b) => a.solCount - b.solCount);
      const hardSlice = pool.slice(0, Math.min(8, pool.length));
      return hardSlice[Math.floor(Math.random() * hardSlice.length)];
    }

    function confirmSingleUserTeam() {
      const inp = document.getElementById('singleUserTeamInput');
      const raw = inp.value.trim();
      if (!raw) {
        showToast('Önce bir takım seçin.');
        return;
      }

      const norm = normalizeText(raw);
      const allowedPool = STATE.pairType === 'club_club'
        ? STATE.selectableEntities.filter(e => e.kind === 'club')
        : STATE.selectableEntities;

      const entity = (STATE.selectedSingleTeam && allowedPool.includes(STATE.selectedSingleTeam))
        ? STATE.selectedSingleTeam
        : allowedPool.find(e => normalizeText(e.label) === norm || getClubCoreKey(e.label) === getClubCoreKey(raw));

      if (!entity) {
        showToast(STATE.pairType === 'club_club'
          ? 'Kulüp + Kulüp modunda listeden bir kulüp seçin.'
          : 'Listeden bir kulüp veya milli takım seçin.');
        return;
      }

      const botChoice = selectBotOpponentEntity(entity);
      if (!botChoice) {
        showToast('Bu takım için eşleşen rakip takım bulunamadı, başka bir takım seçin.');
        return;
      }

      STATE.commonPair = {
        userEntity: entity,
        aiEntity: botChoice,
        solutions: botChoice.solutions
      };

      playShort321Reveal(() => {
        if (STATE.gameEnded) return;
        document.getElementById('singleTeamPickCard').style.display = 'none';
        document.getElementById('commonPlayerContainer').style.display = 'flex';
        document.getElementById('duelRoundResultBox').style.display = 'none';
        document.getElementById('guessBoxContainer').style.display = 'flex';

        document.getElementById('commonLabelA').textContent = `Sen (${entity.kind === 'club' ? 'Kulüp' : 'Milli Takım'})`;
        document.getElementById('commonClubA').textContent = entity.label;
        document.getElementById('commonLabelB').textContent = `${STATE.difficulty} Bot (${botChoice.kind === 'club' ? 'Kulüp' : 'Milli Takım'})`;
        document.getElementById('commonClubB').textContent = botChoice.label;
        document.getElementById('commonPromptText').innerHTML =
          `<strong>${entity.label}</strong> ve <strong>${botChoice.label}</strong> ortak futbolcusunu ${STATE.difficulty} Bot'tan önce bul!`;

        const botStatusEl = document.getElementById('botThinkingStatus');
        document.getElementById('botThinkingText').textContent = `${STATE.difficulty} Bot ortak futbolcu arıyor...`;
        botStatusEl.style.display = 'inline-flex';

        STATE.maxTime = 30;
        STATE.timeLeft = 30;
        updateGameHUD();
        startSingle321Timer();
        scheduleBotGuess();
        setTimeout(() => document.getElementById('playerGuessInput').focus(), 60);
      });
    }

    function playShort321Reveal(onDone) {
      const overlay = document.getElementById('countdownOverlay');
      const numEl = document.getElementById('countdownNum');
      const labelEl = document.getElementById('countdownLabel');
      labelEl.textContent = '3-2-1 TAKIMLAR AÇILIYOR';
      let step = 3;
      numEl.textContent = step;
      overlay.style.display = 'flex';

      const iv = setInterval(() => {
        if (STATE.gameEnded) {
          clearInterval(iv);
          overlay.style.display = 'none';
          return;
        }
        step--;
        if (step >= 1) {
          numEl.textContent = step;
        } else {
          clearInterval(iv);
          overlay.style.display = 'none';
          onDone();
        }
      }, 320);
    }

    function startSingle321Timer() {
      clearInterval(STATE.timerInterval);
      STATE.timerInterval = setInterval(() => {
        if (STATE.gameEnded || STATE.botMatch.roundResolved) {
          clearInterval(STATE.timerInterval);
          return;
        }
        STATE.timeLeft--;
        updateGameHUD();
        if (STATE.timeLeft <= 0) {
          resolveBotMatchRound('timeout', null, 0);
        }
      }, 1000);
    }

    function scheduleBotGuess(overrideDelayMs) {
      clearTimeout(STATE.botTimeout);

      let delayMs = overrideDelayMs;
      if (!delayMs) {
        if (STATE.difficulty === 'Kolay') {
          delayMs = 15000 + Math.random() * 8000;
        } else if (STATE.difficulty === 'Orta') {
          delayMs = 9000 + Math.random() * 6000;
        } else {
          delayMs = 5000 + Math.random() * 5000;
        }
      }

      STATE.botTimeout = setTimeout(() => {
        if (STATE.gameEnded || STATE.botMatch.roundResolved || !STATE.commonPair) return;
        STATE.botMatch.botAttempted = true;

        const winProb = STATE.difficulty === 'Kolay' ? 0.55 : (STATE.difficulty === 'Orta' ? 0.78 : 0.94);
        const unusedSolutions = STATE.commonPair.solutions.filter(p => {
          const pKey = `${p.norm}|${p.mKey}`;
          return !STATE.usedPlayerKeys.has(pKey);
        });

        if (unusedSolutions.length > 0 && Math.random() <= winProb) {
          let chosen = unusedSolutions[0];
          if (STATE.difficulty === 'Kolay') {
            const stars = unusedSolutions.filter(p => p.s === 1);
            const pool = stars.length ? stars : unusedSolutions;
            chosen = pool[Math.floor(Math.random() * pool.length)];
          } else {
            chosen = unusedSolutions[Math.floor(Math.random() * unusedSolutions.length)];
          }

          const pKey = `${chosen.norm}|${chosen.mKey}`;
          STATE.usedPlayerKeys.add(pKey);
          const gained = 40 + Math.max(5, STATE.timeLeft) * 2;
          STATE.botMatch.botScore += gained;
          resolveBotMatchRound('bot', chosen, gained);
        } else {
          document.getElementById('botThinkingText').textContent = `${STATE.difficulty} Bot tahmin hakkını kaçırdı!`;
          if (STATE.botMatch.userLockedOut) {
            resolveBotMatchRound('both_missed', null, 0);
          } else {
            showToast(`🤖 ${STATE.difficulty} Bot bulamadı! Süre bitmeden sen bul!`);
          }
        }
      }, delayMs);
    }

    function checkPlayerMatchesEntity(player, entity) {
      if (entity.kind === 'club') return player.c.includes(entity.label);
      return player.mKey === entity.key;
    }

    function handleCommonPlayerGuess(player) {
      if (STATE.botMatch.roundResolved || STATE.botMatch.userLockedOut) return;

      const { userEntity, aiEntity } = STATE.commonPair;
      const valid = checkPlayerMatchesEntity(player, userEntity) && checkPlayerMatchesEntity(player, aiEntity);
      const pKey = `${player.norm}|${player.mKey}`;

      if (valid) {
        if (STATE.usedPlayerKeys.has(pKey)) {
          showToast('Bu futbolcuyu bu maçta zaten kullandın!');
          return;
        }
        STATE.usedPlayerKeys.add(pKey);
        const gained = 40 + Math.max(5, STATE.timeLeft) * 2;
        STATE.score += gained;
        resolveBotMatchRound('user', player, gained);
      } else {
        STATE.botMatch.userLockedOut = true;
        document.getElementById('guessBoxContainer').style.display = 'none';
        showToast(`Yanlış! ${player.n} ortak oyuncu değil. ${STATE.difficulty} Bot'un hamlesi bekleniyor...`);

        if (STATE.botMatch.botAttempted) {
          resolveBotMatchRound('both_missed', null, 0);
        } else {
          scheduleBotGuess(1800);
        }
      }
    }

    function resolveBotMatchRound(winner, playerObj, gainedPoints) {
      if (STATE.botMatch.roundResolved) return;
      STATE.botMatch.roundResolved = true;
      clearAllGameTimers();

      document.getElementById('guessBoxContainer').style.display = 'none';
      document.getElementById('botThinkingStatus').style.display = 'none';
      updateGameHUD();
      updateBotBannerHUD();

      const { userEntity, aiEntity, solutions } = STATE.commonPair;
      const examples = solutions.slice(0, 6).map(p => p.n).join(', ');
      let title = '';
      let desc = '';
      let summaryLine = '';

      if (winner === 'user') {
        title = `🎉 Round ${STATE.botMatch.round} Kazananı: Sen! (+${gainedPoints} Puan)`;
        desc = `Doğru cevap: <strong>${playerObj.n}</strong><br><span style="font-size:0.82rem;">Diğer olası cevaplar: ${examples}</span>`;
        summaryLine = `Sen kazandın (${playerObj.n} • +${gainedPoints}P)`;
      } else if (winner === 'bot') {
        title = `🤖 Round ${STATE.botMatch.round} Kazananı: ${STATE.difficulty} Bot! (+${gainedPoints} Puan)`;
        desc = `Bot'un cevabı: <strong>${playerObj.n}</strong><br><span style="font-size:0.82rem;">Diğer olası cevaplar: ${examples}</span>`;
        summaryLine = `${STATE.difficulty} Bot kazandı (${playerObj.n} • +${gainedPoints}P)`;
      } else {
        title = `⏱️ Round ${STATE.botMatch.round} Berabere (0 Puan)`;
        desc = `Kimse bulamadı.<br><span style="font-size:0.82rem;">Örnek geçerli cevaplar: ${examples}</span>`;
        summaryLine = `Kimse bulamadı (Örnek: ${solutions[0]?.n || '-'})`;
      }

      STATE.botMatch.history.push(`
        <div class="summary-item">
          <strong>Round ${STATE.botMatch.round}: ${userEntity.label} + ${aiEntity.label}</strong><br>
          <span style="color: ${winner === 'user' ? 'var(--accent)' : (winner === 'bot' ? 'var(--warning)' : 'var(--muted)')};">${summaryLine}</span>
        </div>
      `);

      document.getElementById('duelRoundResultTitle').innerHTML = title;
      document.getElementById('duelRoundResultDesc').innerHTML = desc;
      document.getElementById('nextDuelRoundBtn').textContent =
        STATE.botMatch.round >= STATE.botMatch.maxRounds ? 'Maçı Bitir & Sonucu Gör' : 'Sonraki Rounda Geç';
      document.getElementById('duelRoundResultBox').style.display = 'block';
    }

    async function handleNextRoundClick() {
      if (STATE.mode === 'coklu') {
        await requestNextDuelRound();
        return;
      }

      if (STATE.botMatch.round >= STATE.botMatch.maxRounds) {
        await finishBotMatch();
      } else {
        STATE.botMatch.round++;
        openSingleTeamPicker();
      }
    }

    async function finishBotMatch() {
      STATE.gameEnded = true;
      setTopEndButtonState(true);
      clearAllGameTimers();

      document.getElementById('commonPlayerContainer').style.display = 'none';
      document.getElementById('guessBoxContainer').style.display = 'none';

      const bScore = STATE.botMatch.botScore;
      let matchResult = '🤝 Maç Berabere Bitti!';
      if (STATE.score > bScore) matchResult = `🏆 Tebrikler, ${STATE.difficulty} Bot'u Yendin!`;
      else if (STATE.score < bScore) matchResult = `🤖 ${STATE.difficulty} Bot Maçı Kazandı!`;

      document.getElementById('summaryTitle').textContent = matchResult;
      document.getElementById('summaryScoreBadge').textContent = `Sen: ${STATE.score} — Bot: ${bScore}`;
      document.getElementById('summaryBody').innerHTML = STATE.botMatch.history.join('');
      document.getElementById('summaryPanel').style.display = 'flex';

      await saveSinglePlayerScore();
    }

    /* =========================================================================
       MOD 3: 5-4-3-2-1 TEKLİ
       ========================================================================= */
    function init54321Stages() {
      const candidateClubs = [...getActiveMajorClubs()].sort(() => Math.random() - 0.5);
      const counts = [5, 4, 3, 2, 1];
      const usedCombos = new Set();
      STATE.stages54321 = [];

      for (const reqCount of counts) {
        let foundStage = null;
        const shuffledClubs = [...candidateClubs].sort(() => Math.random() - 0.5);

        for (const club of shuffledClubs) {
          const clubPlayers = STATE.clubIndex.get(club) || [];
          if (clubPlayers.length < reqCount + 2) continue;

          const byNation = new Map();
          for (const p of clubPlayers) {
            if (!p.mKey || p.mKey === 'unknown') continue;
            if (!byNation.has(p.mKey)) {
              byNation.set(p.mKey, {
                mKey: p.mKey,
                country: p.m,
                demonym: p.mDemonym,
                players: []
              });
            }
            byNation.get(p.mKey).players.push(p);
          }

          const validNations = Array.from(byNation.values())
            .filter(g => g.players.length >= reqCount + 1)
            .sort(() => Math.random() - 0.5);

          for (const nat of validNations) {
            const comboKey = `${club}|${nat.mKey}`;
            if (usedCombos.has(comboKey)) continue;
            usedCombos.add(comboKey);

            foundStage = {
              requiredCount: reqCount,
              club,
              nationKey: nat.mKey,
              nationCountry: nat.country,
              nationDemonym: nat.demonym,
              allValidPlayers: nat.players,
              foundPlayers: [],
              revealedPlayers: [],
              status: 'pending'
            };
            break;
          }
          if (foundStage) break;
        }

        if (!foundStage) {
          const fallbackClub = candidateClubs[0] || 'Galatasaray';
          const fallbackPlayers = (STATE.clubIndex.get(fallbackClub) || STATE.players).slice(0, Math.max(reqCount, 5));
          const firstNat = fallbackPlayers[0] || { mKey: 'turkey', m: 'Türkiye', mDemonym: 'Türk' };
          foundStage = {
            requiredCount: reqCount,
            club: fallbackClub,
            nationKey: firstNat.mKey,
            nationCountry: firstNat.m,
            nationDemonym: firstNat.mDemonym,
            allValidPlayers: fallbackPlayers,
            foundPlayers: [],
            revealedPlayers: [],
            status: 'pending'
          };
        }

        STATE.stages54321.push(foundStage);
      }

      STATE.currentStageIdx = 0;
      start54321Stage(0);
    }

    function start54321Stage(idx) {
      if (STATE.gameEnded) return;
      if (idx >= STATE.stages54321.length) {
        finish54321AllStages('🏆 5-4-3-2-1 Tamamlandı!');
        return;
      }

      STATE.currentStageIdx = idx;
      STATE.stageTransitioning = false;
      STATE.maxTime = 75;
      STATE.timeLeft = 75;

      document.getElementById('sequential54321Container').style.display = 'flex';
      document.getElementById('guessBoxContainer').style.display = 'flex';

      render54321CurrentStage();
      updateGameHUD();

      clearInterval(STATE.timerInterval);
      STATE.timerInterval = setInterval(() => {
        if (STATE.gameEnded) {
          clearInterval(STATE.timerInterval);
          return;
        }
        STATE.timeLeft--;
        updateGameHUD();
        if (STATE.timeLeft <= 0) {
          handle54321StageTimeout();
        }
      }, 1000);

      setTimeout(() => document.getElementById('playerGuessInput').focus(), 60);
    }

    function render54321CurrentStage() {
      const stage = STATE.stages54321[STATE.currentStageIdx];
      const stepper = document.getElementById('stepper54321');
      stepper.innerHTML = '';

      STATE.stages54321.forEach((st, i) => {
        if (i > 0) {
          const conn = document.createElement('div');
          conn.className = 'step-connector';
          stepper.appendChild(conn);
        }
        const pill = document.createElement('div');
        let cls = 'step-pill';
        if (i === STATE.currentStageIdx && st.status === 'pending') cls += ' current';
        else if (st.status === 'done') cls += ' done';
        else if (st.status === 'missed') cls += ' missed';
        pill.className = cls;
        pill.textContent = st.requiredCount;
        stepper.appendChild(pill);
      });

      document.getElementById('stageSubtitle').textContent =
        `Aşama ${STATE.currentStageIdx + 1} / 5 • ${stage.foundPlayers.length}/${stage.requiredCount} Bulundu`;
      document.getElementById('stageClubName').textContent = stage.club;
      document.getElementById('stageRequirementText').textContent =
        `${stage.requiredCount} ${stage.nationDemonym} Futbolcu Bul`;

      const grid = document.getElementById('stageSlotsGrid');
      grid.innerHTML = '';

      for (let i = 0; i < stage.requiredCount; i++) {
        const box = document.createElement('div');
        if (stage.foundPlayers[i]) {
          box.className = 'answer-slot filled';
          box.textContent = `✅ ${stage.foundPlayers[i]}`;
        } else if (stage.revealedPlayers[i - stage.foundPlayers.length]) {
          box.className = 'answer-slot revealed';
          box.textContent = `💡 ${stage.revealedPlayers[i - stage.foundPlayers.length]}`;
        } else {
          box.className = 'answer-slot';
          box.textContent = `${i + 1}. Futbolcu`;
        }
        grid.appendChild(box);
      }
    }

    function handle54321Guess(player) {
      if (STATE.stageTransitioning) return;
      const stage = STATE.stages54321[STATE.currentStageIdx];
      const pKey = `${player.norm}|${player.mKey}`;

      if (STATE.usedPlayerKeys.has(pKey)) {
        showToast('Bu futbolcuyu bu oyunda zaten kullandın!');
        return;
      }

      if (player.c.includes(stage.club) && player.mKey === stage.nationKey) {
        STATE.usedPlayerKeys.add(pKey);
        stage.foundPlayers.push(player.n);

        const gained = 20 * STATE.combo;
        STATE.score += gained;
        STATE.combo = Math.min(5, STATE.combo + 1);
        updateGameHUD();
        render54321CurrentStage();

        if (stage.foundPlayers.length >= stage.requiredCount) {
          clearInterval(STATE.timerInterval);
          STATE.stageTransitioning = true;
          stage.status = 'done';
          const stageBonus = stage.requiredCount * 15 + STATE.timeLeft * 2;
          STATE.score += stageBonus;
          updateGameHUD();
          render54321CurrentStage();
          showToast(`${stage.requiredCount}'li aşama tamamlandı! (+${stageBonus} Bonus)`);

          setTimeout(() => {
            start54321Stage(STATE.currentStageIdx + 1);
          }, 1100);
        } else {
          showToast(`Doğru! ${player.n} (${stage.foundPlayers.length}/${stage.requiredCount})`);
        }
      } else {
        STATE.combo = 1;
        updateGameHUD();
        showToast(`Yanlış! ${player.n} (${player.m}) bu şartı sağlamıyor.`);
      }
    }

    function handle54321StageTimeout() {
      if (STATE.stageTransitioning) return;
      clearInterval(STATE.timerInterval);
      STATE.stageTransitioning = true;
      STATE.combo = 1;

      const stage = STATE.stages54321[STATE.currentStageIdx];
      stage.status = 'missed';
      const missingCount = stage.requiredCount - stage.foundPlayers.length;
      stage.revealedPlayers = stage.allValidPlayers
        .filter(p => !stage.foundPlayers.includes(p.n))
        .slice(0, missingCount)
        .map(p => p.n);

      render54321CurrentStage();
      showToast(`75 sn doldu! Kaçan cevaplar gösteriliyor...`);

      setTimeout(() => {
        start54321Stage(STATE.currentStageIdx + 1);
      }, 2200);
    }

    async function finish54321AllStages(titleText) {
      if (STATE.gameEnded) return;
      STATE.gameEnded = true;
      setTopEndButtonState(true);
      clearAllGameTimers();

      document.getElementById('sequential54321Container').style.display = 'none';
      document.getElementById('guessBoxContainer').style.display = 'none';

      const summaryPanel = document.getElementById('summaryPanel');
      document.getElementById('summaryTitle').textContent = titleText;
      document.getElementById('summaryScoreBadge').textContent = `Toplam Skor: ${STATE.score}`;

      const body = document.getElementById('summaryBody');
      body.innerHTML = STATE.stages54321.map(st => {
        const examples = st.allValidPlayers.slice(0, 6).map(p => p.n).join(', ');
        const foundTxt = st.foundPlayers.length ? st.foundPlayers.join(', ') : 'Bulunamadı';
        return `
          <div class="summary-item">
            <strong>${st.requiredCount}P • ${st.club} (${st.nationDemonym})</strong><br>
            <span style="color: var(--accent);">Buldukların (${st.foundPlayers.length}/${st.requiredCount}):</span> ${foundTxt}<br>
            <span style="color: var(--muted);">Örnek Geçerli İsimler:</span> ${examples}
          </div>
        `;
      }).join('');

      summaryPanel.style.display = 'flex';
      await saveSinglePlayerScore();
    }

    /* =========================================================================
       AKILLI AUTOCOMPLETE (Ødegaard -> Odegaard, ÇOKLU KELİME & YAZIM TOLERANSI)
       ========================================================================= */
    function bindAutocompleteKeyboard(inputEl, listEl, onSelect) {
      inputEl.addEventListener('keydown', (e) => {
        const items = Array.from(listEl.querySelectorAll('.autocomplete-item'));
        const isOpen = listEl.style.display === 'block' && items.length > 0;

        if (e.key === 'ArrowDown' && isOpen) {
          e.preventDefault();
          const cur = items.findIndex(el => el.classList.contains('active-item'));
          const next = cur < items.length - 1 ? cur + 1 : 0;
          items.forEach(el => el.classList.remove('active-item'));
          items[next].classList.add('active-item');
          items[next].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'ArrowUp' && isOpen) {
          e.preventDefault();
          const cur = items.findIndex(el => el.classList.contains('active-item'));
          const prev = cur > 0 ? cur - 1 : items.length - 1;
          items.forEach(el => el.classList.remove('active-item'));
          items[prev].classList.add('active-item');
          items[prev].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (isOpen) {
            const active = listEl.querySelector('.autocomplete-item.active-item') || items[0];
            if (active) {
              active.click();
              return;
            }
          }
          listEl.style.display = 'none';
          onSelect();
        }
      });
    }

    function searchPlayersSmart(rawQuery, limit = 12) {
      const q = normalizeText(rawQuery);
      const qLoose = normalizeLoose(rawQuery);
      if (q.length < 2) return [];

      const qTokens = q.split(' ').filter(Boolean);
      const scored = [];

      for (const p of STATE.players) {
        let matchScore = 0;

        if (p.norm === q || p.loose === qLoose) {
          matchScore = 100;
        } else if (p.norm.startsWith(q) || p.loose.startsWith(qLoose)) {
          matchScore = 85;
        } else if (p.tokens.some(t => t.startsWith(q) || normalizeLoose(t).startsWith(qLoose))) {
          matchScore = 75;
        } else if (p.norm.includes(q) || p.loose.includes(qLoose)) {
          matchScore = 60;
        } else if (qTokens.length > 1 && qTokens.every(qt => p.tokens.some(pt => pt.startsWith(qt) || pt.includes(qt)))) {
          matchScore = 55;
        }

        if (matchScore > 0) {
          scored.push({ player: p, score: matchScore + (p.s ? 5 : 0) });
        }
      }

      // Doğrudan eşleşme azsa (örn. "odegard", "lewandoski", "gundogan"), yazım hatası toleransı uygula
      if (scored.length < 5 && q.length >= 4) {
        const seenIds = new Set(scored.map(x => x.player.id));
        const maxDist = q.length >= 7 ? 2 : 1;

        for (const p of STATE.players) {
          if (seenIds.has(p.id)) continue;
          const fullDist = levenshteinDistance(q, p.norm);
          const tokenDist = Math.min(...p.tokens.map(t => levenshteinDistance(q, t)));
          const bestDist = Math.min(fullDist, tokenDist);

          if (bestDist <= maxDist) {
            scored.push({ player: p, score: 40 - bestDist * 10 + (p.s ? 4 : 0) });
          }
        }
      }

      scored.sort((a, b) => b.score - a.score);

      const seenNames = new Set();
      const results = [];
      for (const item of scored) {
        if (seenNames.has(item.player.norm)) continue;
        seenNames.add(item.player.norm);
        results.push(item.player);
        if (results.length >= limit) break;
      }

      return results;
    }

    function setupPlayerAutocomplete() {
      const input = document.getElementById('playerGuessInput');
      const listEl = document.getElementById('autocompleteList');

      input.addEventListener('input', () => {
        STATE.selectedSuggestion = null;
        const matches = searchPlayersSmart(input.value, 12);

        if (matches.length === 0) {
          listEl.style.display = 'none';
          return;
        }

        listEl.innerHTML = '';
        matches.forEach((m, idx) => {
          const item = document.createElement('div');
          item.className = `autocomplete-item ${idx === 0 ? 'active-item' : ''}`;
          item.innerHTML = `<strong>${m.n}</strong>`;
          item.onclick = () => {
            input.value = m.n;
            STATE.selectedSuggestion = m;
            listEl.style.display = 'none';
            submitCurrentGuess();
          };
          listEl.appendChild(item);
        });

        listEl.style.display = 'block';
      });

      bindAutocompleteKeyboard(input, listEl, submitCurrentGuess);

      document.addEventListener('click', (e) => {
        if (!e.target.closest('.guess-box')) listEl.style.display = 'none';
        if (!e.target.closest('.team-select-box')) {
          document.getElementById('singleTeamAutocompleteList').style.display = 'none';
        }
        if (!e.target.closest('#secretTeamPicker')) {
          document.getElementById('clubAutocompleteList').style.display = 'none';
        }
      });
    }

    function setupSingleTeamAutocomplete() {
      const input = document.getElementById('singleUserTeamInput');
      const listEl = document.getElementById('singleTeamAutocompleteList');

      input.addEventListener('input', () => {
        const q = normalizeText(input.value);
        STATE.selectedSingleTeam = null;

        if (q.length < 2) {
          listEl.style.display = 'none';
          return;
        }

        const majorSet = new Set(getActiveMajorClubs());
        const allowedPool = STATE.pairType === 'club_club'
          ? STATE.selectableEntities.filter(e => e.kind === 'club')
          : STATE.selectableEntities;

        const matches = allowedPool
          .filter(e => normalizeText(e.label).includes(q))
          .sort((a, b) => {
            const aMajor = (a.kind === 'nation' || majorSet.has(a.label)) ? 1 : 0;
            const bMajor = (b.kind === 'nation' || majorSet.has(b.label)) ? 1 : 0;
            if (bMajor !== aMajor) return bMajor - aMajor;
            const aStarts = normalizeText(a.label).startsWith(q) ? 1 : 0;
            const bStarts = normalizeText(b.label).startsWith(q) ? 1 : 0;
            return bStarts - aStarts;
          })
          .slice(0, 10);

        if (!matches.length) {
          listEl.style.display = 'none';
          return;
        }

        listEl.innerHTML = '';
        matches.forEach((ent, idx) => {
          const item = document.createElement('div');
          item.className = `autocomplete-item ${idx === 0 ? 'active-item' : ''}`;
          item.innerHTML = `<strong>${ent.label}</strong><span class="autocomplete-meta">${ent.sub}</span>`;
          item.onclick = () => {
            input.value = ent.label;
            STATE.selectedSingleTeam = ent;
            listEl.style.display = 'none';
            confirmSingleUserTeam();
          };
          listEl.appendChild(item);
        });
        listEl.style.display = 'block';
      });

      bindAutocompleteKeyboard(input, listEl, confirmSingleUserTeam);
    }

    function setupRoomClubAutocomplete() {
      const input = document.getElementById('secretTeamInput');
      const listEl = document.getElementById('clubAutocompleteList');

      input.addEventListener('input', () => {
        const q = normalizeText(input.value);
        if (q.length < 2) {
          listEl.style.display = 'none';
          return;
        }
        const matches = STATE.allClubs
          .filter(c => normalizeText(c).includes(q))
          .slice(0, 10);

        if (!matches.length) {
          listEl.style.display = 'none';
          return;
        }

        listEl.innerHTML = '';
        matches.forEach((club, idx) => {
          const item = document.createElement('div');
          item.className = `autocomplete-item ${idx === 0 ? 'active-item' : ''}`;
          item.innerHTML = `<strong>${club}</strong><span class="autocomplete-meta">Kulüp</span>`;
          item.onclick = () => {
            input.value = club;
            listEl.style.display = 'none';
          };
          listEl.appendChild(item);
        });
        listEl.style.display = 'block';
      });

      bindAutocompleteKeyboard(input, listEl, confirmSecretTeam);
    }

    function submitCurrentGuess() {
      if (STATE.gameEnded) return;
      const input = document.getElementById('playerGuessInput');
      const raw = input.value.trim();
      if (!raw) return;

      const normGuess = normalizeText(raw);
      const looseGuess = normalizeLoose(raw);
      let candidates = STATE.players.filter(p => p.norm === normGuess || p.loose === looseGuess);

      // Eğer kullanıcı "Odegaard" gibi tam soyad yazıp Enter'a bastıysa tek eşleşen oyuncuyu otomatik bul
      if (candidates.length === 0) {
        const smartTop = searchPlayersSmart(raw, 3);
        if (smartTop.length > 0 && (smartTop[0].tokens.includes(normGuess) || levenshteinDistance(normGuess, smartTop[0].norm) <= 1)) {
          candidates = STATE.players.filter(p => p.norm === smartTop[0].norm);
        }
      }

      input.value = '';
      STATE.selectedSuggestion = null;
      document.getElementById('autocompleteList').style.display = 'none';

      if (candidates.length === 0) {
        STATE.combo = 1;
        updateGameHUD();
        showToast('Veritabanında bu isimde futbolcu bulunamadı.');
        return;
      }

      let matchedPlayer = candidates[0];

      if (STATE.mode === 'tekli' && STATE.commonPair) {
        const { userEntity, aiEntity } = STATE.commonPair;
        const validMatch = candidates.find(p =>
          checkPlayerMatchesEntity(p, userEntity) && checkPlayerMatchesEntity(p, aiEntity)
        );
        if (validMatch) matchedPlayer = validMatch;
        handleCommonPlayerGuess(matchedPlayer);
      } else if (STATE.mode === '54321') {
        const stage = STATE.stages54321[STATE.currentStageIdx];
        const validMatch = candidates.find(p =>
          p.c.includes(stage.club) && p.mKey === stage.nationKey
        );
        if (validMatch) matchedPlayer = validMatch;
        handle54321Guess(matchedPlayer);
      } else if (STATE.mode === 'coklu') {
        const room = STATE.room.lastState;
        if (room) {
          const validMatch = candidates.find(p =>
            p.c.includes(room.kurucuTakim) && p.c.includes(room.misafirTakim)
          );
          if (validMatch) matchedPlayer = validMatch;
        }
        handleDuelGuess(matchedPlayer);
      }
    }

    /* =========================================================================
       HUD & SKOR KAYDI
       ========================================================================= */
    function updateGameHUD() {
      document.getElementById('gameTimer').textContent = Math.max(0, STATE.timeLeft);
      document.getElementById('gameScore').textContent = STATE.score;

      if (STATE.mode === 'coklu') {
        const maxR = Number(STATE.room.lastState?.toplamRound || STATE.room.maxRounds || 7);
        document.getElementById('gameCombo').textContent = `${STATE.room.lastState?.round || 1}/${maxR}`;
      } else if (STATE.mode === '54321') {
        const curStage = STATE.stages54321[STATE.currentStageIdx];
        document.getElementById('gameCombo').textContent = curStage ? `${curStage.requiredCount}P` : '-';
      } else {
        document.getElementById('gameCombo').textContent = `${STATE.botMatch.round}/${STATE.botMatch.maxRounds}`;
      }

      const pct = Math.max(0, (STATE.timeLeft / STATE.maxTime) * 100);
      const bar = document.getElementById('timerBar');
      bar.style.width = `${pct}%`;
      bar.classList.toggle('danger', STATE.timeLeft <= 8);
    }

    async function saveSinglePlayerScore() {
      if (STATE.score <= 0) return;
      const oyun = STATE.mode === '54321' ? '54321' : '321-tekli';
      const not = await Arena.skorKaydet(oyun, { skor: STATE.score, zorluk: STATE.difficulty });
      if (not) showToast(not);
    }

    /* =========================================================================
       MOD 2: 3-2-1 ÇOKLU OYUNCU 1v1 DÜELLO (5 / 7 / 10 ROUND)
       ========================================================================= */
    async function createRoom() {
      if (!STATE.user.isLoggedIn) {
        showToast('1v1 Düello için önce giriş yapmalısın.');
        Arena.girisAc();
        return;
      }
      try {
        const res = await apiPost({
          action: 'odaKur',
          kullanici: STATE.user.username,
          filtre: 'Hepsi',
          toplamRound: STATE.room.maxRounds
        });
        if (res && res.status === 'ok') {
          STATE.room.code = res.odaKodu;
          STATE.room.rol = 'kurucu';
          STATE.room.lastRoundStarted = 0;
          STATE.room.guessSubmittedThisRound = false;
          openRoomWaitingUI(res.odaKodu);
          startRoomPolling();
        } else {
          showToast(res?.message || 'Oda kurulamadı.');
        }
      } catch (e) {
        showToast('Sunucu bağlantı hatası.');
      }
    }

    async function joinRoom() {
      if (!STATE.user.isLoggedIn) {
        showToast('1v1 Düello için önce giriş yapmalısın.');
        Arena.girisAc();
        return;
      }
      const odaKodu = document.getElementById('joinRoomCodeInput').value.trim().toUpperCase();
      if (odaKodu.length < 4) {
        showToast('Geçerli bir oda kodu girin.');
        return;
      }
      try {
        const res = await apiPost({
          action: 'odayaKatil',
          odaKodu,
          kullanici: STATE.user.username
        });
        if (res && res.status === 'ok') {
          STATE.room.code = res.odaKodu;
          STATE.room.rol = 'misafir';
          STATE.room.lastRoundStarted = 0;
          STATE.room.guessSubmittedThisRound = false;
          openRoomWaitingUI(res.odaKodu);
          startRoomPolling();
        } else {
          showToast(res?.message || 'Odaya katılınamadı.');
        }
      } catch (e) {
        showToast('Sunucu bağlantı hatası.');
      }
    }

    function openRoomWaitingUI(code) {
      document.getElementById('displayRoomCode').textContent = code;
      document.getElementById('roomRoundBadge').textContent = `Round 1 / ${STATE.room.maxRounds}`;
      document.getElementById('roomHostName').textContent = STATE.room.rol === 'kurucu' ? STATE.user.username : '-';
      document.getElementById('roomGuestName').textContent = STATE.room.rol === 'misafir' ? STATE.user.username : 'Bekleniyor...';
      document.getElementById('secretTeamPicker').style.display = 'none';
      document.getElementById('secretTeamInput').value = '';
      document.getElementById('roomReadyBtn').disabled = false;
      document.getElementById('roomReadyBtn').textContent = 'Hazır!';
      switchScreen('roomLobbyScreen');
    }

    async function confirmSecretTeam() {
      const rawTeam = document.getElementById('secretTeamInput').value.trim();
      const canonical = STATE.allClubs.find(
        c => normalizeText(c) === normalizeText(rawTeam) || getClubCoreKey(c) === getClubCoreKey(rawTeam)
      );
      if (!canonical) {
        showToast('Listeden geçerli bir kulüp seçin.');
        return;
      }

      document.getElementById('roomReadyBtn').disabled = true;
      document.getElementById('roomReadyBtn').textContent = 'Onaylandı ✓';

      try {
        const res = await apiPost({
          action: 'takimSecVeHazirOl',
          odaKodu: STATE.room.code,
          rol: STATE.room.rol,
          takim: canonical
        });
        if (res && res.status === 'ayni_takim') {
          showToast(res.message);
          document.getElementById('roomReadyBtn').disabled = false;
          document.getElementById('roomReadyBtn').textContent = 'Hazır!';
        }
      } catch (e) {
        showToast('Takım gönderilemedi.');
        document.getElementById('roomReadyBtn').disabled = false;
      }
    }

    async function leaveRoom() {
      clearInterval(STATE.room.pollInterval);
      clearAllGameTimers();
      if (STATE.apiUrl && STATE.room.code) {
        try {
          await apiPost({
            action: 'odadanCik',
            odaKodu: STATE.room.code,
            kullanici: STATE.user.username
          });
        } catch (e) {}
      }
      STATE.room.code = null;
      switchScreen('lobbyScreen');
    }

    function startRoomPolling() {
      clearInterval(STATE.room.pollInterval);
      STATE.room.pollInterval = setInterval(async () => {
        if (!STATE.room.code) return;
        try {
          const room = await apiGet({
            action: 'odaDurumu',
            odaKodu: STATE.room.code,
            kullanici: STATE.user.username,
            rol: STATE.room.rol
          });
          if (!room || room.status !== 'ok') return;
          STATE.room.lastState = room;
          syncDuelRoomState(room);
        } catch (e) {}
      }, 2000);
    }

    function syncDuelRoomState(room) {
      const maxRounds = Number(room.toplamRound || STATE.room.maxRounds || 7);

      if (room.durum === 'rakip_cikti' || room.durum === 'iptal') {
        clearInterval(STATE.room.pollInterval);
        clearAllGameTimers();
        showToast('Rakip odadan ayrıldı veya oda iptal edildi.');
        STATE.room.code = null;
        switchScreen('lobbyScreen');
        return;
      }

      if (room.durum === 'bekliyor' || room.durum === 'takim_secimi' || room.durum === 'ayni_takim_uyarisi') {
        clearAllGameTimers();
        switchScreen('roomLobbyScreen');
        document.getElementById('roomRoundBadge').textContent = `Round ${room.round} / ${maxRounds}`;
        document.getElementById('roomStateBadge').textContent = room.durum === 'bekliyor' ? 'Rakip Bekleniyor' : 'Gizli Takım Seçimi';
        document.getElementById('roomHostName').textContent = room.kurucu || '-';
        document.getElementById('roomGuestName').textContent = room.misafir || 'Bekleniyor...';
        document.getElementById('roomHostStatus').textContent = room.kurucuHazir === 'EVET' ? 'Hazır ✓' : 'Takım seçiyor...';
        document.getElementById('roomGuestStatus').textContent = !room.misafir
          ? 'Bağlantı bekleniyor'
          : (room.misafirHazir === 'EVET' ? 'Hazır ✓' : 'Takım seçiyor...');

        if (room.misafir) {
          document.getElementById('secretTeamPicker').style.display = 'block';
        }

        const myReady = STATE.room.rol === 'kurucu' ? room.kurucuHazir : room.misafirHazir;
        if (myReady !== 'EVET') {
          document.getElementById('roomReadyBtn').disabled = false;
          document.getElementById('roomReadyBtn').textContent = 'Hazır!';
        }
        return;
      }

      if (room.durum === 'oynaniyor') {
        STATE.gameEnded = false;
        setTopEndButtonState(false);
        switchScreen('gameScreen');
        document.getElementById('duelLiveBanner').style.display = 'flex';
        document.getElementById('singleTeamPickCard').style.display = 'none';
        document.getElementById('commonPlayerContainer').style.display = 'flex';
        document.getElementById('sequential54321Container').style.display = 'none';
        document.getElementById('summaryPanel').style.display = 'none';
        document.getElementById('botThinkingStatus').style.display = 'none';
        document.getElementById('duelRoundResultBox').style.display = 'none';

        document.getElementById('duelSideALabel').textContent = '1. Oyuncu:';
        document.getElementById('duelSideBLabel').textContent = '2. Oyuncu:';
        document.getElementById('duelHostInfo').textContent = `${room.kurucu} (${room.kurucuPuan}P)`;
        document.getElementById('duelGuestInfo').textContent = `${room.misafir} (${room.misafirPuan}P)`;
        document.getElementById('duelRoundInfo').textContent = `Round ${room.round} / ${maxRounds}`;
        document.getElementById('commonLabelA').textContent = `${room.kurucu} Seçimi`;
        document.getElementById('commonLabelB').textContent = `${room.misafir} Seçimi`;
        document.getElementById('commonClubA').textContent = room.kurucuTakim;
        document.getElementById('commonClubB').textContent = room.misafirTakim;
        document.getElementById('commonPromptText').innerHTML =
          `Hem <strong>${Arena.kacir(room.kurucuTakim)}</strong> hem <strong>${Arena.kacir(room.misafirTakim)}</strong> forması giymiş ortak futbolcuyu ilk sen bul!`;

        STATE.score = STATE.room.rol === 'kurucu' ? Number(room.kurucuPuan || 0) : Number(room.misafirPuan || 0);
        document.getElementById('timerLabel').textContent = 'Süre';
        document.getElementById('scoreLabel').textContent = 'Puan';
        document.getElementById('thirdStatLabel').textContent = 'Round';
        updateGameHUD();

        const startMs = Number(room.roundBaslangicMs || 0);
        if (startMs && STATE.room.lastRoundStarted !== startMs) {
          STATE.room.lastRoundStarted = startMs;
          STATE.room.guessSubmittedThisRound = false;
          document.getElementById('guessBoxContainer').style.display = 'flex';
          startDuelRoundCountdown(startMs);
        }
        return;
      }

      if (room.durum === 'round_bitti' || room.durum === 'round_gecersiz') {
        clearAllGameTimers();
        switchScreen('gameScreen');
        document.getElementById('guessBoxContainer').style.display = 'none';
        document.getElementById('duelRoundResultBox').style.display = 'block';
        document.getElementById('duelHostInfo').textContent = `${room.kurucu} (${room.kurucuPuan}P)`;
        document.getElementById('duelGuestInfo').textContent = `${room.misafir} (${room.misafirPuan}P)`;
        document.getElementById('duelRoundInfo').textContent = `Round ${room.round} / ${maxRounds}`;
        document.getElementById('duelRoundResultTitle').textContent =
          room.durum === 'round_bitti' ? `Round ${room.round} / ${maxRounds} Tamamlandı!` : `Round ${room.round} Geçersiz!`;
        document.getElementById('duelRoundResultDesc').textContent = room.roundKazananlar || '';
        document.getElementById('nextDuelRoundBtn').textContent =
          Number(room.round) >= maxRounds ? 'Maçı Bitir & Sonucu Gör' : 'Sonraki Rounda Geç';
        return;
      }

      if (room.durum === 'oyun_bitti') {
        clearInterval(STATE.room.pollInterval);
        clearAllGameTimers();
        finishDuelMatch(room);
      }
    }

    function startDuelRoundCountdown(startMs) {
      clearAllGameTimers();
      const overlay = document.getElementById('countdownOverlay');
      const numEl = document.getElementById('countdownNum');
      document.getElementById('countdownLabel').textContent = '3-2-1 BAŞLIYOR';
      STATE.maxTime = 30;
      STATE.timeLeft = 30;
      updateGameHUD();

      const waitTick = setInterval(() => {
        const diff = startMs - Date.now();
        if (diff > 0) {
          overlay.style.display = 'flex';
          numEl.textContent = Math.ceil(diff / 1000);
        } else {
          clearInterval(waitTick);
          overlay.style.display = 'none';
          document.getElementById('playerGuessInput').focus();

          STATE.timerInterval = setInterval(async () => {
            STATE.timeLeft--;
            updateGameHUD();
            if (STATE.timeLeft <= 0) {
              clearInterval(STATE.timerInterval);
              if (STATE.room.rol === 'kurucu') {
                await apiPost({ action: 'sureDoldu', odaKodu: STATE.room.code });
              }
            }
          }, 1000);
        }
      }, 200);
    }

    async function handleDuelGuess(player) {
      if (STATE.room.guessSubmittedThisRound) {
        showToast('Bu round için tahmin hakkını zaten kullandın!');
        return;
      }
      const room = STATE.room.lastState;
      if (!room || room.durum !== 'oynaniyor') return;

      const dogruMu = player.c.includes(room.kurucuTakim) && player.c.includes(room.misafirTakim);
      STATE.room.guessSubmittedThisRound = true;
      document.getElementById('guessBoxContainer').style.display = 'none';

      try {
        const res = await apiPost({
          action: 'tahminSonucuBildir',
          odaKodu: STATE.room.code,
          rol: STATE.room.rol,
          dogruMu,
          kalanSaniye: STATE.timeLeft,
          tahmin: player.n
        });
        if (dogruMu) {
          showToast(`Doğru tahmin: ${player.n}! (+${res?.puan || 0} Puan)`);
        } else {
          showToast(`Yanlış! ${player.n} ortak oyuncu değil. Rakip bekleniyor...`);
        }
      } catch (e) {
        showToast('Tahmin gönderilemedi.');
      }
    }

    async function requestNextDuelRound() {
      try {
        await apiPost({
          action: 'sonrakiRound',
          odaKodu: STATE.room.code,
          toplamRound: STATE.room.maxRounds
        });
      } catch (e) {}
    }

    async function finishDuelMatch(room) {
      STATE.gameEnded = true;
      setTopEndButtonState(true);

      const kPuan = Number(room.kurucuPuan || 0);
      const mPuan = Number(room.misafirPuan || 0);
      const benimPuan = STATE.room.rol === 'kurucu' ? kPuan : mPuan;
      const rakipPuan = STATE.room.rol === 'kurucu' ? mPuan : kPuan;
      const kazandiMi = benimPuan > rakipPuan;

      document.getElementById('commonPlayerContainer').style.display = 'none';
      document.getElementById('guessBoxContainer').style.display = 'none';

      document.getElementById('summaryTitle').textContent = kazandiMi
        ? '🏆 1v1 Düelloyu Kazandın!'
        : (benimPuan === rakipPuan ? '🤝 1v1 Düello Berabere!' : '⚔️ 1v1 Düello Tamamlandı');
      document.getElementById('summaryScoreBadge').textContent = `Sen: ${benimPuan} — Rakip: ${rakipPuan}`;
      document.getElementById('summaryBody').innerHTML = `
        <div class="summary-item">
          <strong>${Arena.kacir(room.kurucu)}:</strong> ${kPuan} Puan &nbsp;|&nbsp; <strong>${Arena.kacir(room.misafir)}:</strong> ${mPuan} Puan
        </div>
      `;
      document.getElementById('summaryPanel').style.display = 'flex';

      if (benimPuan > 0) {
        const not = await Arena.skorKaydet('321-coklu', { odaKodu: STATE.room.code });
        if (not) showToast(not);
      }

      STATE.room.code = null;
    }

    /* =========================================================================
       LİDERLİK TABLOSU
       ========================================================================= */
    async function openLeaderboard() {
      switchScreen('leaderboardScreen');
      const tbody = document.getElementById('leaderboardBody');
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: var(--muted);">Yükleniyor...</td></tr>';

      try {
        STATE.leaderboards = await Arena.u321Liderlik();
      } catch (e) { showToast(e.message); }

      const firstPill = document.querySelector('#leaderboardScreen .pill');
      selectLeaderboardTab('tekliBuAy', firstPill);
    }

    function selectLeaderboardTab(key, el) {
      if (el) {
        el.parentElement.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
        el.classList.add('active');
      }

      const isMulti = key.startsWith('coklu');
      document.getElementById('lbExtraHeader').textContent = isMulti ? 'Galibiyet' : 'Zorluk';

      const rows = STATE.leaderboards ? (STATE.leaderboards[key] || []) : [];
      const tbody = document.getElementById('leaderboardBody');

      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color: var(--muted);">Henüz kayıt yok.</td></tr>';
        return;
      }

      tbody.innerHTML = rows.slice(0, 10).map((r, idx) => {
        const rank = r.sira || (idx + 1);
        const isFirst = rank === 1;
        return `
          <tr class="${isFirst ? 'rank-1' : ''}">
            <td>${isFirst ? '⭐ 1' : rank}</td>
            <td>${Arena.kacir(r.kullanici)}</td>
            <td>${r.skor}</td>
            <td>${r.ekstra !== undefined && r.ekstra !== '' ? r.ekstra : '-'}</td>
          </tr>
        `;
      }).join('');
    }
  