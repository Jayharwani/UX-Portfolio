import { mountHero } from '../src/hero3d/mountHero.js';

mountHero(document.querySelector('canvas'), { tagline: document.querySelector('.tag') });
