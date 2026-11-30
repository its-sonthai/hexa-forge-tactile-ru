import './styles/game.css';
import { HexaCrusherGame } from './game/HexaCrusherGame.js';

window.addEventListener('DOMContentLoaded', () => {
  window.hexaForge = new HexaCrusherGame();
});
