import { CONFISSOES_SLUG } from "@/lib/confissoesCurriculum";

/**
 * Versículos de Confissões de Fé por extenso, na NVI (Nova Versão Internacional,
 * Biblica), copiados do YouVersion (versão 129) e conferidos um a um em 29/12/2026.
 * Enquanto o banco não tiver verse_text, a tela e o PDF usam este texto.
 * Só entra quando a referência do banco é a mesma daqui, para nunca pôr o versículo errado.
 * O dia 16 (antiga pausa) não aparece em lugar nenhum e fica de fora.
 */
export const CONFISSOES_VERSICULOS_NVI: Record<number, { reference: string; text: string }> = {
  1: { reference: "Salmos 46:10", text: "Parem de lutar e saibam que eu sou Deus! Serei exaltado entre as nações, serei exaltado na terra." },
  2: { reference: "Isaías 43:19", text: "Vejam, eu farei uma coisa nova! Ela está prestes a acontecer! Vocês não a percebem? Até no deserto vou abrir um caminho e riachos no ermo." },
  3: { reference: "1 Pedro 5:7", text: "Lancem sobre ele toda a sua ansiedade, porque ele cuida de vocês." },
  4: { reference: "2 Coríntios 12:9", text: "Ele, porém, me disse: ‘A minha graça é suficiente para você, pois o meu poder se aperfeiçoa na fraqueza’. Portanto, eu me gloriarei ainda mais alegremente nas minhas fraquezas, para que o poder de Cristo repouse em mim." },
  5: { reference: "Filipenses 4:7", text: "Então, a paz de Deus, que excede todo o entendimento, guardará o coração e os pensamentos de vocês em Cristo Jesus." },
  6: { reference: "Romanos 15:13", text: "Que o Deus da esperança os encha de toda alegria e paz por crerem nele, para que vocês transbordem na esperança e no poder do Espírito Santo." },
  7: { reference: "2 Coríntios 10:12", text: "Não temos a pretensão de nos igualar ou de nos comparar com alguns que recomendam a si mesmos. Quando eles se medem e se comparam consigo mesmos, agem sem entendimento." },
  8: { reference: "Mateus 5:14", text: "Vocês são a luz do mundo. Não se pode esconder uma cidade construída sobre um monte." },
  9: { reference: "Mateus 5:16", text: "Da mesma forma, brilhe a luz de vocês diante dos homens, para que vejam as suas boas obras e glorifiquem a seu Pai, que está nos céus." },
  10: { reference: "Ester 4:14", text: "Se você ficar calada nesta hora, socorro e livramento surgirão de outra parte para os judeus, mas você e a família do seu pai serão mortos. Quem sabe se não foi para um momento como este que você chegou à posição de rainha?" },
  11: { reference: "Romanos 8:37", text: "Mas em todas essas coisas somos mais que vencedores por meio daquele que nos amou." },
  12: { reference: "Deuteronômio 31:8", text: "O próprio SENHOR irá à sua frente e estará com você; ele nunca o deixará nem o abandonará. Não tenha medo! Não desanime!" },
  13: { reference: "João 15:16", text: "Vocês não me escolheram, mas eu os escolhi e designei para que vão e deem fruto, um fruto que permaneça, a fim de que o Pai dê a vocês o que pedirem em meu nome." },
  14: { reference: "Gálatas 6:9", text: "Não nos cansemos de fazer o bem, pois no tempo próprio colheremos se não desistirmos." },
  15: { reference: "Jeremias 31:3", text: "O SENHOR lhe apareceu no passado, dizendo: ‘Eu a amei com amor eterno; com amor leal a atraí’." },
  17: { reference: "Tiago 1:5", text: "Se algum de vocês tem falta de sabedoria, peça-a a Deus, que a todos dá generosamente sem reprovar ninguém, e lhe será concedida." },
  18: { reference: "Lamentações 3:22-23", text: "Graças ao grande amor do SENHOR é que não somos consumidos, pois as suas misericórdias são inesgotáveis. Renovam-se cada manhã; grande é a sua fidelidade!" },
  19: { reference: "2 Coríntios 5:7", text: "Pois vivemos por fé, não pelo que vemos." },
  20: { reference: "Provérbios 31:25", text: "Reveste-se de força e dignidade; sorri diante do futuro." },
  21: { reference: "Filipenses 4:6-7", text: "Não andem ansiosos por coisa alguma, mas em tudo, por meio da oração e da súplica, com ação de graças, apresentem os seus pedidos a Deus. Então, a paz de Deus, que excede todo o entendimento, guardará o coração e os pensamentos de vocês em Cristo Jesus." },
  22: { reference: "Tiago 1:19", text: "Meus amados irmãos, tenham isto em mente: sejam todos prontos para ouvir, tardios para falar e tardios para irar-se." },
  23: { reference: "Mateus 5:9", text: "Bem-aventurados os pacificadores, pois serão chamados filhos de Deus." },
  24: { reference: "Provérbios 15:1", text: "A resposta calma desvia a fúria, mas a palavra ríspida desperta a ira." },
  25: { reference: "Colossenses 3:13", text: "Suportem uns aos outros e perdoem as queixas que tiverem uns contra os outros. Perdoem como o Senhor os perdoou." },
  26: { reference: "Efésios 2:10", text: "Porque fomos feitos por Deus, criados em Cristo Jesus, para boas obras, as quais Deus preparou previamente para que andássemos nelas." },
  27: { reference: "Romanos 8:1", text: "Portanto, agora já não há condenação para os que estão em Cristo Jesus." },
  28: { reference: "1 Coríntios 6:20", text: "Foram comprados por um preço. Portanto, glorifiquem a Deus com o corpo de vocês." },
  29: { reference: "Provérbios 4:23", text: "Acima de tudo, guarde o seu coração, pois dele origina a vida." },
  30: { reference: "Filipenses 1:6", text: "Estou convencido de que aquele que começou a boa obra em vocês há de completá-la até o dia de Cristo Jesus." },
};

const sameReference = (a: string, b: string) =>
  a.replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, " ").trim().toLowerCase() ===
  b.replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();

/** Preenche verse_text de um dia de Confissões de Fé quando o banco ainda não tem o texto. */
export function withNviVerse<D extends { day_number: number; verse_reference: string | null; verse_text: string | null }>(
  slug: string | undefined | null,
  day: D,
): D {
  if (slug !== CONFISSOES_SLUG || day.verse_text?.trim() || !day.verse_reference) return day;
  const verse = CONFISSOES_VERSICULOS_NVI[day.day_number];
  if (!verse || !sameReference(verse.reference, day.verse_reference)) return day;
  return { ...day, verse_text: verse.text };
}
