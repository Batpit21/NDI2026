import * as ex from 'excalibur';

import people from './images/AH-People2.png';
import coin from './images/coin.png';
import dirtFrontImageSrc from './images/dirt_front.png';
import dirtBackImageSrc from './images/dirt_back.png';

import groundDigWavSource from './sounds/dig.wav';
import groundDigMp3Source from './sounds/dig.mp3';
import clankWavSource from './sounds/clank.wav';
import clankMp3Source from './sounds/clank.mp3';

export const Resources = {
	// The player: 3 frames x 4 directions (down, left, right, up), 64x64 each.
	PlayerImage: new ex.ImageSource(people),
	// Exhibit plinths: a coin spinning over 6 frames of 32x32.
	EventImage: new ex.ImageSource(coin),
	WallImage: new ex.ImageSource(dirtFrontImageSrc),
	FloorImage: new ex.ImageSource(dirtBackImageSrc),
	// Sounds: breaking a wall, hitting a load-bearing one.
	DigSound: new ex.Sound(groundDigWavSource, groundDigMp3Source),
	ClankSound: new ex.Sound(clankMp3Source, clankWavSource)
};
