import type { Locale } from '@/core/types/game';

export interface TranslationDictionary {
  readonly brand: {
    readonly tagline: string;
    readonly privacyBadge: string;
    readonly githubAria: string;
    readonly backToHub: string;
  };
  readonly hub: {
    readonly eyebrow: string;
    readonly headlineStart: string;
    readonly headlineAccent: string;
    readonly subheadline: string;
    readonly ctaOpenMap: string;
    readonly ctaImportSave: string;
    readonly featuredBadge: string;
    readonly featuredStats: (
      markers: number,
      packages: number,
      rampages: number,
      stunts: number,
      vehicles: number
    ) => string;
    readonly activeProgressLabel: string;
    readonly launchMap: string;
    readonly importNow: string;
    readonly roadmapTitle: string;
    readonly roadmapSubtitle: string;
    readonly comingSoon: string;
    readonly compareTitle: string;
    readonly compareSubtitle: string;
    readonly compareFeature: string;
    readonly compareRows: readonly {
      readonly feature: string;
      readonly atlas: string;
      readonly mapgenie: string;
      readonly gtasnp: string;
      readonly wand: string;
    }[];
    readonly footerNote: string;
    readonly openSourceNote: string;
  };
  readonly map: {
    readonly toggleSidebar: string;
    readonly importSave: string;
    readonly telemetry: string;
    readonly garages: string;
    readonly layerLabel: string;
    readonly layerRadar: string;
    readonly layerColor: string;
    readonly shortcuts: string;
    readonly zoomIn: string;
    readonly zoomOut: string;
    readonly resetView: string;
    readonly coordsLabel: string;
    readonly dropOverlayTitle: string;
    readonly dropOverlaySubtitle: string;
    readonly searchPlaceholder: string;
    readonly clearSearch: string;
    readonly allIslands: string;
    readonly hideCollected: string;
    readonly routeOptimizer: string;
    readonly routeActiveSummary: (stops: number, dist: string) => string;
    readonly routeEmpty: string;
    readonly selectAll: string;
    readonly selectNone: string;
    readonly completionTitle: string;
    readonly completionSubtitle: string;
    readonly exportJson: string;
    readonly importJson: string;
    readonly resetProfile: string;
    readonly resetConfirmTitle: string;
    readonly resetConfirmDesc: string;
    readonly cancel: string;
    readonly confirm: string;
    readonly groupLabels: {
      readonly collectibles: string;
      readonly challenges: string;
      readonly world: string;
      readonly pickups: string;
      readonly services: string;
      readonly custom: string;
    };
    readonly customPinsTitle: string;
    readonly addCustomPinTitle: string;
    readonly pinTitleLabel: string;
    readonly pinNoteLabel: string;
    readonly pinColorLabel: string;
    readonly savePin: string;
    readonly deletePin: string;
    readonly customPinDefaultTitle: string;
    readonly markCollected: string;
    readonly unmarkCollected: string;
    readonly copyLink: string;
    readonly openGarageChecklist: string;
    readonly altSpawnBadge: string;
    readonly primarySpawnBadge: string;
    readonly linkedPairNote: string;
    readonly missableLabel: string;
    readonly islandLabel: string;
    readonly coordinatesLabel: string;
    readonly emptyCustomPins: string;
  };
  readonly profiles: {
    readonly label: string;
    readonly newProfile: string;
    readonly renameProfile: string;
    readonly deleteProfile: string;
    readonly namePlaceholder: string;
    readonly create: string;
    readonly save: string;
    readonly cannotDeleteLast: string;
    readonly defaultName: string;
  };
  readonly saveModal: {
    readonly title: string;
    readonly subtitle: string;
    readonly dropPrompt: string;
    readonly dropHint: string;
    readonly selectFile: string;
    readonly privacyBanner: string;
    readonly pathsTitle: string;
    readonly copyPath: string;
    readonly classicPathLabel: string;
    readonly platformsNote: string;
    readonly demoTitle: string;
    readonly demoLoad68: string;
    readonly demoDownloadSav: string;
    readonly syncingTitle: string;
    readonly successTitle: string;
    readonly formatGsgDe: string;
    readonly formatGvas: string;
    readonly formatClassic: string;
    readonly parseLatency: (ms: number) => string;
    readonly diffAdded: (n: number) => string;
    readonly diffTotal: (n: number) => string;
    readonly summaryPackages: string;
    readonly summaryRampages: string;
    readonly summaryStunts: string;
    readonly summaryChallenges: string;
    readonly summaryGarages: string;
    readonly warningsTitle: string;
    readonly closeAndExplore: string;
    readonly openTelemetry: string;
    readonly errorTitle: string;
    readonly errorUnsupportedExt: string;
    readonly errorUnknown: string;
  };
  readonly telemetry: {
    readonly title: string;
    readonly noSaveTitle: string;
    readonly noSaveDesc: string;
    readonly importCta: string;
    readonly progressLabel: string;
    readonly fileLabel: string;
    readonly parsedIn: string;
    readonly money: string;
    readonly lastMission: string;
    readonly noneMission: string;
    readonly currentIsland: string;
    readonly clock: string;
    readonly daysPassed: string;
    readonly peopleKilled: string;
    readonly missionsPassed: string;
    readonly islandBreakdownTitle: string;
    readonly packagesLabel: string;
    readonly rampagesLabel: string;
    readonly stuntsLabel: string;
    readonly focusOnMap: string;
  };
  readonly garages: {
    readonly title: string;
    readonly subtitle: string;
    readonly deliveredLabel: (done: number, total: number) => string;
    readonly viewOnMap: string;
    readonly close: string;
    readonly markAll: string;
    readonly clearAll: string;
  };
  readonly shortcuts: {
    readonly title: string;
    readonly subtitle: string;
    readonly items: readonly { readonly key: string; readonly desc: string }[];
  };
  readonly toasts: {
    readonly linkCopied: string;
    readonly pathCopied: string;
    readonly backupExported: string;
    readonly backupImported: string;
    readonly backupInvalid: string;
    readonly profileReset: string;
    readonly profileCreated: string;
    readonly saveSynced: (pct: number) => string;
    readonly demoDownloaded: string;
    readonly customPinAdded: string;
    readonly customPinDeleted: string;
  };
  readonly islands: {
    readonly portland: string;
    readonly staunton: string;
    readonly shoreside: string;
  };
}

export const TRANSLATIONS: Record<Locale, TranslationDictionary> = {
  'pt-BR': {
    brand: {
      tagline: 'Mapas Interativos Gratuitos',
      privacyBadge: '100% Local · Zero Ads',
      githubAria: 'Código-fonte no GitHub',
      backToHub: 'Voltar ao Hub',
    },
    hub: {
      eyebrow: 'Cartografia tática · Zero Paywall · Browser-Local',
      headlineStart: 'O mapa 100% definitivo de',
      headlineAccent: 'Liberty City.',
      subheadline:
        'Importe seu arquivo .sav (Definitive Edition UE4 GVAS) ou .b clássico direto no navegador. Sincronize pacotes, rampages, saltos, desafios e 39 veículos de garagem em menos de 5 milissegundos.',
      ctaOpenMap: 'Abrir Mapa de Liberty City',
      ctaImportSave: 'Importar Save .sav / .b',
      featuredBadge: 'Disponível agora',
      featuredStats: (markers, packages, rampages, stunts, vehicles) =>
        `${markers} marcadores · ${packages} pacotes · ${rampages} rampages · ${stunts} saltos · ${vehicles} veículos`,
      activeProgressLabel: 'Progresso no perfil ativo',
      launchMap: 'Abrir Mapa Interativo',
      importNow: 'Sincronizar Save',
      roadmapTitle: 'Roadmap Multi-Jogos',
      roadmapSubtitle:
        'Mesma engine cartográfica modular, sem anúncios e com suporte futuro a Save Sync local.',
      comingSoon: 'Em breve',
      compareTitle: 'Por que AtlasGG?',
      compareSubtitle:
        'Construído para resolver cada frustração real da comunidade de completionists.',
      compareFeature: 'Recurso',
      compareRows: [
        {
          feature: 'Paywall / Limite de marcadores',
          atlas: 'Zero · 100% Grátis',
          mapgenie: 'Limite de 100 (Pro)',
          gtasnp: 'Gratuito',
          wand: 'Plano pago',
        },
        {
          feature: 'Anúncios e pop-ups',
          atlas: 'Zero anúncios',
          mapgenie: 'Sim (banner/vídeo)',
          gtasnp: 'Banners',
          wand: 'Sim',
        },
        {
          feature: 'App desktop obrigatório',
          atlas: 'Não · 100% Web',
          mapgenie: 'Não',
          gtasnp: 'Não',
          wand: 'Sim (Overwolf)',
        },
        {
          feature: 'Save Sync GTA III DE (.sav GVAS)',
          atlas: 'Sim · Parser local',
          mapgenie: 'Não',
          gtasnp: 'Parcial (clássico)',
          wand: 'Em memória',
        },
        {
          feature: 'Otimizador de Rota TSP',
          atlas: 'Sim · Integrado',
          mapgenie: 'Não',
          gtasnp: 'Não',
          wand: 'Não',
        },
        {
          feature: 'Privacidade do arquivo de save',
          atlas: 'Nunca sai do PC',
          mapgenie: 'N/A',
          gtasnp: 'Upload ao servidor',
          wand: 'Processo local',
        },
      ],
      footerNote: 'AtlasGG · Dados de coordenadas baseados em jeanropke/GTA3Map (Public Domain).',
      openSourceNote: 'Projeto independente sem vínculo com Rockstar Games ou Take-Two.',
    },
    map: {
      toggleSidebar: 'Alternar painel lateral (B)',
      importSave: 'Importar Save (.sav / .b)',
      telemetry: 'Telemetria',
      garages: 'Garagens',
      layerLabel: 'Camada do mapa',
      layerRadar: 'Radar',
      layerColor: 'Colorido',
      shortcuts: 'Atalhos de teclado (?)',
      zoomIn: 'Aproximar mapa',
      zoomOut: 'Afastar mapa',
      resetView: 'Centralizar Liberty City',
      coordsLabel: 'Coords',
      dropOverlayTitle: 'Solte seu arquivo .sav ou .b aqui',
      dropOverlaySubtitle: 'Decodificação 100% local no seu navegador — nenhum byte é enviado.',
      searchPlaceholder: 'Buscar marcador, arma, desafio... (/)',
      clearSearch: 'Limpar busca',
      allIslands: 'Todas',
      hideCollected: 'Ocultar Coletados',
      routeOptimizer: 'Rota Otimizada',
      routeActiveSummary: (stops, dist) => `${stops} paradas · ~${dist}m`,
      routeEmpty: 'Nenhum pendente visível',
      selectAll: 'Todos',
      selectNone: 'Nenhum',
      completionTitle: 'Rastreador 100%',
      completionSubtitle: '100 pacotes · 20 rampages · 20 saltos · 8 desafios',
      exportJson: 'Exportar JSON',
      importJson: 'Importar JSON',
      resetProfile: 'Resetar',
      resetConfirmTitle: 'Resetar progresso deste perfil?',
      resetConfirmDesc:
        'Todos os marcadores coletados, garagens e telemetria deste perfil serão zerados. Pinos personalizados serão mantidos.',
      cancel: 'Cancelar',
      confirm: 'Resetar',
      groupLabels: {
        collectibles: 'Colecionáveis 100%',
        challenges: 'Missões & Desafios',
        world: 'Transporte, Emergência & Distritos',
        pickups: 'Sobrevivência & Pickups',
        services: 'Serviços & Lojas',
        custom: 'Meus Pinos',
      },
      customPinsTitle: 'Pinos Personalizados',
      addCustomPinTitle: 'Novo Pino Personalizado',
      pinTitleLabel: 'Título',
      pinNoteLabel: 'Nota (opcional)',
      pinColorLabel: 'Cor do pino',
      savePin: 'Salvar Pino',
      deletePin: 'Remover Pino',
      customPinDefaultTitle: 'Pino sem título',
      markCollected: 'Marcar como coletado',
      unmarkCollected: 'Desmarcar coletado',
      copyLink: 'Copiar Link',
      openGarageChecklist: 'Abrir Checklist Import/Export',
      altSpawnBadge: 'Trigger Alternativo',
      primarySpawnBadge: 'Trigger Primário',
      linkedPairNote: 'Sincronizado com o trigger gêmeo (conta 1/20 Rampages).',
      missableLabel: 'Alerta de Zona / Missable',
      islandLabel: 'Ilha',
      coordinatesLabel: 'Mundo (X, Y)',
      emptyCustomPins: 'Clique com o botão direito no mapa para adicionar um pino.',
    },
    profiles: {
      label: 'Perfil local',
      newProfile: 'Novo Perfil',
      renameProfile: 'Renomear',
      deleteProfile: 'Excluir',
      namePlaceholder: 'Ex: Run 100% Speedrun',
      create: 'Criar',
      save: 'Salvar',
      cannotDeleteLast: 'É necessário manter ao menos 1 perfil.',
      defaultName: 'Liberty City Principal',
    },
    saveModal: {
      title: 'Sincronizar Save de GTA III',
      subtitle: 'Suporte a Definitive Edition (.sav UE4 GVAS) e Clássico RenderWare (.b).',
      dropPrompt: 'Arraste seu arquivo .sav ou .b para cá',
      dropHint: 'ou clique para selecionar no seu computador',
      selectFile: 'Selecionar arquivo',
      privacyBanner: '100% local no navegador — seu arquivo nunca sai do seu PC',
      pathsTitle: 'Onde encontrar seu save no Windows',
      copyPath: 'Copiar caminho',
      classicPathLabel: 'Versão Clássica (.b):',
      platformsNote:
        'Compatível com PC (Steam, Rockstar Launcher, Epic). Saves de console são encriptados pela plataforma.',
      demoTitle: 'Sem o save em mãos? Teste agora:',
      demoLoad68: 'Testar Save Demo (68% Completo)',
      demoDownloadSav: 'Baixar .sav de Teste',
      syncingTitle: 'Decodificando blocos binários...',
      successTitle: 'Save sincronizado com sucesso!',
      formatGsgDe: 'Definitive Edition (.sav)',
      formatGvas: 'UE4 GVAS (.sav)',
      formatClassic: 'Clássico (.b)',
      parseLatency: (ms) => `${ms.toFixed(2)} ms`,
      diffAdded: (n) => `+${n} novos`,
      diffTotal: (n) => `${n} marcados`,
      summaryPackages: 'Pacotes',
      summaryRampages: 'Rampages',
      summaryStunts: 'Saltos',
      summaryChallenges: 'Desafios',
      summaryGarages: 'Veículos',
      warningsTitle: 'Avisos do parser',
      closeAndExplore: 'Explorar Mapa',
      openTelemetry: 'Ver Telemetria',
      errorTitle: 'Não foi possível ler o arquivo',
      errorUnsupportedExt: 'Formato inválido. Selecione um arquivo .sav ou .b de GTA III.',
      errorUnknown: 'Erro inesperado ao decodificar o save.',
    },
    telemetry: {
      title: 'Telemetria do Save',
      noSaveTitle: 'Nenhum save importado neste perfil',
      noSaveDesc:
        'Importe um arquivo .sav (Definitive Edition) ou .b (Clássico) para ver estatísticas em tempo real e progresso por ilha.',
      importCta: 'Importar Save Agora',
      progressLabel: 'Progresso Oficial',
      fileLabel: 'Arquivo',
      parsedIn: 'Parseado em',
      money: 'Dinheiro',
      lastMission: 'Última Missão',
      noneMission: 'Nenhuma',
      currentIsland: 'Ilha Atual',
      clock: 'Relógio In-Game',
      daysPassed: 'Dias Passados',
      peopleKilled: 'Eliminações',
      missionsPassed: 'Missões',
      islandBreakdownTitle: 'Progresso por Ilha',
      packagesLabel: 'Pacotes',
      rampagesLabel: 'Rampages',
      stuntsLabel: 'Saltos',
      focusOnMap: 'Focar no Mapa',
    },
    garages: {
      title: 'Garagens Import/Export',
      subtitle: 'Checklist completo dos 39 veículos necessários para 100%.',
      deliveredLabel: (done, total) => `${done}/${total} entregues`,
      viewOnMap: 'Ver Garagem no Mapa',
      close: 'Fechar',
      markAll: 'Marcar todos',
      clearAll: 'Limpar aba',
    },
    shortcuts: {
      title: 'Atalhos de Teclado',
      subtitle: 'Navegue rápido sem tirar a mão do teclado.',
      items: [
        { key: '/', desc: 'Focar busca de marcadores' },
        { key: 'H', desc: 'Alternar ocultar coletados' },
        { key: 'R', desc: 'Alternar rota otimizada (TSP)' },
        { key: 'U', desc: 'Abrir importação de save (.sav / .b)' },
        { key: 'B', desc: 'Abrir ou recolher sidebar' },
        { key: '?', desc: 'Mostrar este guia de atalhos' },
        { key: 'Esc', desc: 'Fechar modal, drawer ou popover' },
      ],
    },
    toasts: {
      linkCopied: 'Link do marcador copiado!',
      pathCopied: 'Caminho copiado para a área de transferência!',
      backupExported: 'Backup JSON exportado!',
      backupImported: 'Backup JSON restaurado com sucesso!',
      backupInvalid: 'Arquivo JSON de backup inválido.',
      profileReset: 'Perfil resetado.',
      profileCreated: 'Novo perfil criado!',
      saveSynced: (pct) => `Save sincronizado (${pct.toFixed(1)}% oficial)!`,
      demoDownloaded: 'Arquivo demo GTA3SF1_demo68.sav baixado!',
      customPinAdded: 'Pino personalizado salvo!',
      customPinDeleted: 'Pino personalizado removido.',
    },
    islands: {
      portland: 'Portland',
      staunton: 'Staunton Island',
      shoreside: 'Shoreside Vale',
    },
  },
  en: {
    brand: {
      tagline: 'Free Interactive Maps',
      privacyBadge: '100% Local · Zero Ads',
      githubAria: 'Source code on GitHub',
      backToHub: 'Back to Hub',
    },
    hub: {
      eyebrow: 'Tactical Cartography · Zero Paywall · Browser-Local',
      headlineStart: 'The definitive 100% map for',
      headlineAccent: 'Liberty City.',
      subheadline:
        'Drop your .sav (Definitive Edition UE4 GVAS) or classic .b file right in your browser. Sync hidden packages, rampages, stunts, challenges, and 39 garage vehicles in under 5 milliseconds.',
      ctaOpenMap: 'Open Liberty City Map',
      ctaImportSave: 'Import .sav / .b Save',
      featuredBadge: 'Live now',
      featuredStats: (markers, packages, rampages, stunts, vehicles) =>
        `${markers} markers · ${packages} packages · ${rampages} rampages · ${stunts} stunts · ${vehicles} vehicles`,
      activeProgressLabel: 'Active profile progress',
      launchMap: 'Launch Interactive Map',
      importNow: 'Sync Save',
      roadmapTitle: 'Multi-Game Roadmap',
      roadmapSubtitle:
        'Same modular cartographic engine, ad-free forever, built for local Save Sync.',
      comingSoon: 'Coming soon',
      compareTitle: 'Why AtlasGG?',
      compareSubtitle:
        'Engineered to solve every real pain point reported by completionist communities.',
      compareFeature: 'Feature',
      compareRows: [
        {
          feature: 'Paywall / Marker cap',
          atlas: 'Zero · 100% Free',
          mapgenie: '100 marker limit (Pro)',
          gtasnp: 'Free',
          wand: 'Paid tier',
        },
        {
          feature: 'Ads & pop-ups',
          atlas: 'Zero ads',
          mapgenie: 'Yes (banners/video)',
          gtasnp: 'Banners',
          wand: 'Yes',
        },
        {
          feature: 'Required desktop app',
          atlas: 'No · 100% Web',
          mapgenie: 'No',
          gtasnp: 'No',
          wand: 'Yes (Overwolf)',
        },
        {
          feature: 'GTA III DE Save Sync (.sav GVAS)',
          atlas: 'Yes · Local parser',
          mapgenie: 'No',
          gtasnp: 'Partial (classic)',
          wand: 'In-memory',
        },
        {
          feature: 'TSP Route Optimizer',
          atlas: 'Yes · Built-in',
          mapgenie: 'No',
          gtasnp: 'No',
          wand: 'No',
        },
        {
          feature: 'Save file privacy',
          atlas: 'Never leaves your PC',
          mapgenie: 'N/A',
          gtasnp: 'Uploaded to server',
          wand: 'Local process',
        },
      ],
      footerNote: 'AtlasGG · Coordinate data derived from jeanropke/GTA3Map (Public Domain).',
      openSourceNote: 'Independent fan tool, unaffiliated with Rockstar Games or Take-Two.',
    },
    map: {
      toggleSidebar: 'Toggle sidebar (B)',
      importSave: 'Import Save (.sav / .b)',
      telemetry: 'Telemetry',
      garages: 'Garages',
      layerLabel: 'Map layer',
      layerRadar: 'Radar',
      layerColor: 'Color',
      shortcuts: 'Keyboard shortcuts (?)',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      resetView: 'Center Liberty City',
      coordsLabel: 'Coords',
      dropOverlayTitle: 'Drop your .sav or .b save file here',
      dropOverlaySubtitle: '100% browser-local decoding — zero bytes ever leave your device.',
      searchPlaceholder: 'Search marker, weapon, challenge... (/)',
      clearSearch: 'Clear search',
      allIslands: 'All',
      hideCollected: 'Hide Collected',
      routeOptimizer: 'Optimized Route',
      routeActiveSummary: (stops, dist) => `${stops} stops · ~${dist}m`,
      routeEmpty: 'No pending markers visible',
      selectAll: 'All',
      selectNone: 'None',
      completionTitle: '100% Tracker',
      completionSubtitle: '100 packages · 20 rampages · 20 stunts · 8 challenges',
      exportJson: 'Export JSON',
      importJson: 'Import JSON',
      resetProfile: 'Reset',
      resetConfirmTitle: 'Reset this profile progress?',
      resetConfirmDesc:
        'All collected markers, garage bitmasks, and telemetry for this profile will be cleared. Custom pins are kept.',
      cancel: 'Cancel',
      confirm: 'Reset',
      groupLabels: {
        collectibles: '100% Collectibles',
        challenges: 'Missions & Challenges',
        world: 'Transit, Emergency & Districts',
        pickups: 'Survival & Pickups',
        services: 'Services & Shops',
        custom: 'My Pins',
      },
      customPinsTitle: 'Custom Pins',
      addCustomPinTitle: 'New Custom Pin',
      pinTitleLabel: 'Title',
      pinNoteLabel: 'Note (optional)',
      pinColorLabel: 'Pin color',
      savePin: 'Save Pin',
      deletePin: 'Delete Pin',
      customPinDefaultTitle: 'Untitled pin',
      markCollected: 'Mark collected',
      unmarkCollected: 'Mark uncollected',
      copyLink: 'Copy Link',
      openGarageChecklist: 'Open Import/Export Checklist',
      altSpawnBadge: 'Alternate Trigger',
      primarySpawnBadge: 'Primary Trigger',
      linkedPairNote: 'Linked with twin trigger (counts as 1/20 Rampages).',
      missableLabel: 'Hostile / Missable Alert',
      islandLabel: 'Island',
      coordinatesLabel: 'World (X, Y)',
      emptyCustomPins: 'Right-click anywhere on the map to add a custom pin.',
    },
    profiles: {
      label: 'Local profile',
      newProfile: 'New Profile',
      renameProfile: 'Rename',
      deleteProfile: 'Delete',
      namePlaceholder: 'e.g. 100% Speedrun',
      create: 'Create',
      save: 'Save',
      cannotDeleteLast: 'At least 1 profile must remain.',
      defaultName: 'Main Liberty City',
    },
    saveModal: {
      title: 'Sync GTA III Save File',
      subtitle: 'Supports Definitive Edition (.sav UE4 GVAS) and Classic RenderWare (.b).',
      dropPrompt: 'Drag your .sav or .b file here',
      dropHint: 'or click to browse your computer',
      selectFile: 'Browse file',
      privacyBanner: '100% local in your browser — your file never leaves your PC',
      pathsTitle: 'Where to find your save on Windows',
      copyPath: 'Copy path',
      classicPathLabel: 'Classic Version (.b):',
      platformsNote:
        'Works with PC (Steam, Rockstar Launcher, Epic). Console saves are platform-encrypted.',
      demoTitle: 'No save handy? Test it now:',
      demoLoad68: 'Load Demo Save (68% Complete)',
      demoDownloadSav: 'Download Test .sav',
      syncingTitle: 'Decoding binary save blocks...',
      successTitle: 'Save synced successfully!',
      formatGsgDe: 'Definitive Edition (.sav)',
      formatGvas: 'UE4 GVAS (.sav)',
      formatClassic: 'Classic (.b)',
      parseLatency: (ms) => `${ms.toFixed(2)} ms`,
      diffAdded: (n) => `+${n} new`,
      diffTotal: (n) => `${n} tracked`,
      summaryPackages: 'Packages',
      summaryRampages: 'Rampages',
      summaryStunts: 'Stunts',
      summaryChallenges: 'Challenges',
      summaryGarages: 'Vehicles',
      warningsTitle: 'Parser warnings',
      closeAndExplore: 'Explore Map',
      openTelemetry: 'Open Telemetry',
      errorTitle: 'Unable to parse save file',
      errorUnsupportedExt: 'Unsupported file type. Pick a GTA III .sav or .b file.',
      errorUnknown: 'Unexpected error while decoding the save.',
    },
    telemetry: {
      title: 'Save Telemetry',
      noSaveTitle: 'No save synced in this profile',
      noSaveDesc:
        'Import a .sav (Definitive Edition) or .b (Classic) save to inspect real-time stats and island breakdowns.',
      importCta: 'Import Save Now',
      progressLabel: 'Official Progress',
      fileLabel: 'File',
      parsedIn: 'Parsed in',
      money: 'Cash',
      lastMission: 'Last Mission',
      noneMission: 'None',
      currentIsland: 'Current Island',
      clock: 'In-Game Clock',
      daysPassed: 'Days Passed',
      peopleKilled: 'Eliminations',
      missionsPassed: 'Missions',
      islandBreakdownTitle: 'Island Breakdown',
      packagesLabel: 'Packages',
      rampagesLabel: 'Rampages',
      stuntsLabel: 'Stunts',
      focusOnMap: 'Focus on Map',
    },
    garages: {
      title: 'Import/Export Garages',
      subtitle: 'Complete checklist of all 39 vehicles required for 100%.',
      deliveredLabel: (done, total) => `${done}/${total} delivered`,
      viewOnMap: 'View Garage on Map',
      close: 'Close',
      markAll: 'Check all',
      clearAll: 'Clear tab',
    },
    shortcuts: {
      title: 'Keyboard Shortcuts',
      subtitle: 'Navigate faster without leaving the keyboard.',
      items: [
        { key: '/', desc: 'Focus marker search' },
        { key: 'H', desc: 'Toggle hide collected' },
        { key: 'R', desc: 'Toggle optimized route (TSP)' },
        { key: 'U', desc: 'Open save upload modal (.sav / .b)' },
        { key: 'B', desc: 'Toggle sidebar' },
        { key: '?', desc: 'Show keyboard shortcuts' },
        { key: 'Esc', desc: 'Close modal, drawer, or popover' },
      ],
    },
    toasts: {
      linkCopied: 'Marker link copied!',
      pathCopied: 'Path copied to clipboard!',
      backupExported: 'JSON backup exported!',
      backupImported: 'JSON backup restored!',
      backupInvalid: 'Invalid backup JSON file.',
      profileReset: 'Profile reset.',
      profileCreated: 'New profile created!',
      saveSynced: (pct) => `Save synced (${pct.toFixed(1)}% official)!`,
      demoDownloaded: 'Downloaded demo save GTA3SF1_demo68.sav!',
      customPinAdded: 'Custom pin saved!',
      customPinDeleted: 'Custom pin deleted.',
    },
    islands: {
      portland: 'Portland',
      staunton: 'Staunton Island',
      shoreside: 'Shoreside Vale',
    },
  },
};
