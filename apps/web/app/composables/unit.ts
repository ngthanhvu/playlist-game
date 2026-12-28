import { gameInfo, isBetGame, type RoomView } from '@game/shared'

export const unitOf = (room: RoomView) => (room.config.coins ? 'xu' : gameInfo(room.config.game).unit)
/** Số xu thì có dấu chấm hàng nghìn; điểm và chip để nguyên. */
export const showScore = (score: number, unit: string) =>
  `${unit === 'xu' ? formatXu(score) : score} ${unit}`.replace('-', '−')
/** "cược 100 xu/ván", hoặc "ăn xu" với game tự đặt cược. */
export const stakeText = ({ game, stake }: Pick<RoomView['config'], 'game' | 'stake'>) =>
  isBetGame(game) ? 'ăn xu' : `cược ${stake} xu/${gameInfo(game).unit}`
