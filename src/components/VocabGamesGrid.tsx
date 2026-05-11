import { vocabGames } from "@/modules/vocab/vocabGames";
export function VocabGamesGrid() { return <section className="grid grid-2">{vocabGames.map((game) => <article className="card" key={game.gameId}><p className="kicker">{game.coreSkill}</p><h3>{game.name}</h3><p>{game.goal}</p><p><strong>IELTS use:</strong> {game.ieltsUse}</p></article>)}</section>; }
