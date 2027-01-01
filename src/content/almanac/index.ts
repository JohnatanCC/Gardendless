import { trickOf, type Trick } from '@/domain/battle/training';
import type { ZombieStats } from '@/domain/battle/types';

export interface AlmanacPageText {
  /** Apelido, embaixo do nome. */
  nickname: string;
  /** A história dela, sem compromisso com a verdade. */
  story: string;
  /** Dica que ajuda de verdade na fase. */
  tip: string;
}

/** O que as plantas dizem quando alguém faz carinho. */
export interface PlantPageText extends AlmanacPageText {
  lines: readonly string[];
}

export const PLANT_PAGES: Record<string, PlantPageText> = {
  'emaranhalga-lancadora': {
    nickname: 'A que veio do fundo da piscina',
    story:
      'Saiu da água porque ninguém devolvia as algas que ela jogava. Em terra firme, continua sem receber nenhuma de volta.',
    tip: 'As algas passam por cima da porta e estouram balões.',
    lines: ['Cuidado, estou molhada!', 'Quer uma alga? Tenho mil.', 'Glub.'],
  },
  'dispara-ervilha-solar': {
    nickname: 'Brilha mais que o próprio futuro',
    story:
      'Engoliu um raio de sol por engano, no verão. Desde então dorme de máscara, porque não consegue se apagar.',
    tip: 'Ataca e ainda paga o próprio preço em sol, com o tempo.',
    lines: ['Trouxe protetor solar?', 'Hoje estou radiante!', 'Ai, esquentou.'],
  },
  carnivora: {
    nickname: 'Come de boca aberta',
    story:
      'Diz que está de dieta: só um zumbi por refeição. Mastiga quarenta segundos cada um, como mandou a avó.',
    tip: 'Enquanto mastiga, ela fica indefesa. Ponha uma Noz na frente.',
    lines: ['Tem um sapato no meu dente.', 'Você parece gostoso. Brincadeira.', 'Nhac!'],
  },
  'dispara-ervilha': {
    nickname: 'A primeira da fila, sempre',
    story:
      'A mãe dizia para não cuspir comida. Ela transformou o defeito em profissão e manda um cartão à mãe todo Natal.',
    tip: 'Barata e confiável. Duas na mesma fileira seguram quase todo começo de fase.',
    lines: ['Mira é tudo na vida.', 'Ptu! Desculpa, reflexo.', 'Ervilha é fruta, sabia?'],
  },
  girassol: {
    nickname: 'Acorda cantando',
    story:
      'Ninguém nunca a viu de mau humor. As vizinhas de canteiro consideram isso o maior defeito dela.',
    tip: 'Plante duas ou três antes de tudo: sem sol não há jardim.',
    lines: ['Bom dia, bom dia, bom dia!', 'Lá-lá-lá!', 'Você é meu raio de sol.'],
  },
  noz: {
    nickname: 'Dura por fora, sensível por dentro',
    story:
      'Já levou mais mordida do que elogio. Guarda todas as marcas e conta a história de cada uma, sem que ninguém peça.',
    tip: 'Ponha na frente das atacantes. Quando as rachas abrirem, troque por outra.',
    lines: ['Faz cócegas na casca!', 'Essa rachadura? Foi num domingo.', 'Eu aguento.'],
  },
  'repolho-pulta': {
    nickname: 'Salada em alta velocidade',
    story:
      'Estudou física sozinha, jogando repolho no telhado do vizinho. Passou com nota dez; o telhado, não.',
    tip: 'Passa por cima de portas e custa pouco. Ótima contra portas e balões.',
    lines: ['Verdura faz bem. Exceto para eles.', 'Parábola perfeita!', 'Alface é minha prima.'],
  },
  'batata-mina': {
    nickname: 'Paciência explosiva',
    story:
      'Passa catorze segundos meditando embaixo da terra. Depois disso, não aceita que pisem nela. Literalmente.',
    tip: 'Plante cedo e longe: ela precisa de tempo para armar.',
    lines: ['Não. Pise. Em mim.', 'Inspira… expira… BUM.', 'Estou quase pronta!'],
  },
  duplaervilha: {
    nickname: 'Repete o que disse. Repete o que disse',
    story:
      'Nunca conseguiu dar uma opinião só. Nos jogos de tabuleiro, pede para jogar duas vezes, duas vezes.',
    tip: 'O dobro de ervilhas por quadrado: ponha onde a fileira está mais apertada.',
    lines: ['Oi! Oi!', 'Obrigada! Obrigada!', 'Uma é pouco. Uma é pouco.'],
  },
  cacto: {
    nickname: 'Abraço, só de longe',
    story:
      'Coleciona balões estourados. Diz que é arte. Quando a visita demora, se enterra e finge que não está.',
    tip: 'Três espinhos estouram um balão, e a porta não segura nenhum deles.',
    lines: ['Eu avisei que espeta.', 'Carinho com luva, por favor.', 'Balão? Onde?!'],
  },
  alfaceberg: {
    nickname: 'Fria por fora, mais fria por dentro',
    story:
      'Foi esquecida no fundo da geladeira e gostou. Hoje acha a primavera um exagero e anda com a própria neve.',
    tip: 'Plante bem no quadrado dos zumbis. Parados e depois lentos, eles levam muito mais tiros.',
    lines: ['Brrr… que calor!', 'Fecha a porta da geladeira!', 'Calma. Esfria a cabeça.'],
  },
  'pimenta-fantasma': {
    nickname: 'Ardida até no além',
    story:
      'Foi esquecida no fundo de um vidro de conserva e voltou para reclamar. É um doce de pimenta, até alguém chegar perto demais.',
    tip: 'Quanto mais zumbis juntos à frente, mais depressa ela enche e mais forte é a explosão.',
    lines: ['Buuu! Assustei?', 'Atravesso parede, mas bato na porta.', 'Só um golinho de vida…'],
  },
  'folha-infernal': {
    nickname: 'Esquentadinha do jardim',
    story:
      'Nasceu de uma fogueira de São João que ninguém apagou direito. Não aceita crítica, sombra nem regador.',
    tip: 'O tornado pega a fileira inteira, até portas e balões. Ponha uma Noz na frente: quem para para morder queima mais.',
    lines: ['Tá quente ou sou eu?', 'Regador? Nem pense nisso.', 'Alguém trouxe marshmallow?'],
  },
  gelevilha: {
    nickname: 'Resfriada desde que brotou',
    story:
      'Não espirra: dispara. Já foi ao médico, que receitou repouso e um cachecol. Ela congelou o cachecol.',
    tip: 'Ponha junto de quem bate forte: o gelo deixa os zumbis lentos, e o décimo tiro congela um deles.',
    lines: ['A… a… atchim!', 'Aceito um chá. Gelado.', 'Meu nariz é o canhão.'],
  },
};

export const ZOMBIE_PAGES: Record<string, AlmanacPageText> = {
  'zumbi-basico': {
    nickname: 'Funcionário do mês desde 1987',
    story:
      'Perdeu o ônibus, a hora e um pedaço da orelha, nessa ordem. Ainda usa gravata, para o caso de haver reunião.',
    tip: 'Uma ou duas atacantes por fileira dão conta dele.',
  },
  'zumbi-bandeira': {
    nickname: 'Líder de torcida da horda',
    story:
      'Achou a bandeira no lixo e foi promovido na mesma hora. Não sabe o que está escrito nela, mas acredita muito.',
    tip: 'Deixa os vizinhos mais rápidos e fortes. Derrube-o primeiro.',
  },
  zumbinho: {
    nickname: 'Cabeça grande, ideia nenhuma',
    story: 'Pequeno, mas com muita vontade. Pediu carona ao gigante uma vez. Uma vez só.',
    tip: 'Tem metade da vida dos outros. Não gaste nada caro com ele.',
  },
  'zumbi-de-vaso': {
    nickname: 'Jardineiro ao contrário',
    story:
      'Queria flores na cabeça e ficou só com o vaso. Rega toda manhã e não entende por que nada cresce.',
    tip: 'Quebre o vaso e sobra um zumbi comum. Comece a atirar cedo.',
  },
  'zumbi-de-balde': {
    nickname: 'Goteira ambulante',
    story: 'Entrou no balde para pegar o sabão. Hoje ouve tudo com eco e acha a própria voz linda.',
    tip: 'Aguenta muito. Junte ataques na mesma fileira ou chame a Carnívora.',
  },
  'zumbi-porta': {
    nickname: 'Entra sem bater, mas traz a porta',
    story:
      'Cansou de encontrar portas fechadas e passou a andar com a sua. Bate antes de entrar em qualquer lugar.',
    tip: 'Ervilhas param na tela. Use espinhos ou arremessos.',
  },
  'zumbi-saltador': {
    nickname: 'Medalha de ouro em pular a cerca',
    story:
      'Treinou a vida toda para um salto. Conseguiu depois dela. Solta a vara no fim e sempre se arrepende.',
    tip: 'Só pula uma vez. Gaste o salto dele com uma planta barata na frente.',
  },
  'zumbi-do-balao': {
    nickname: 'Passageiro sem bilhete',
    story:
      'Amarrou o balão na barriga para não perder. Agora quem está perdido é ele, a meio metro do chão.',
    tip: 'O balão aguenta 50 de dano. Use arremessos, o tornado da Folha Infernal ou os espinhos do Cacto.',
  },
  gigante: {
    nickname: 'O chão avisa quando ele vem',
    story:
      'Usa um tronco de árvore para tudo: bater, coçar as costas e abrir potes. Os potes não costumam sobreviver.',
    tip: 'Esmaga qualquer planta em um golpe. Com metade da vida, lança o zumbinho das costas: deixe uma defesa perto da casa.',
  },
  'es-garg-ot': {
    nickname: 'Devagar e sempre em cima de você',
    story:
      'Saiu de casa com a casa nas costas e enfeitou a fachada com placas de trânsito. Nunca obedeceu a nenhuma.',
    tip: 'Ocupa duas fileiras e esmaga tudo. Os espinhos do Cacto furam a concha e valem em dobro.',
  },
};

const TRICK_LABELS: Record<Exclude<Trick, 'hat'>, string> = {
  rally: 'Agitar a bandeira',
  door: 'Testar a porta',
  vault: 'Saltar',
  balloon: 'Estourar o balão',
  smash: 'Esmagar',
  spin: 'Girar',
  bite: 'Dar um lanche',
};

/** O texto do botão que mostra o truque de cada zumbi. */
export function trickLabel(stats: ZombieStats) {
  const trick = trickOf(stats);
  if (trick !== 'hat') return TRICK_LABELS[trick];
  return stats.hat?.kind === 'bucket' ? 'Quebrar o balde' : 'Quebrar o vaso';
}
