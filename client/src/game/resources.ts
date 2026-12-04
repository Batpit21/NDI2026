import * as ex from 'excalibur';

import beetle from "./images/beetle.png";
import people from "./images/AH-People2.png";
import event from "./images/coin.png";
import dirtFrontImageSrc from "./images/dirt_front.png";
import dirtBackImageSrc from "./images/dirt_back.png";

import groundDigWavSource from "./sounds/dig.wav";
import groundDigMp3Source from "./sounds/dig.mp3";
import clankWavSource from "./sounds/clank.wav";
import clankMp3Source from "./sounds/clank.mp3";

export const Resources = {
    BeetleImage: new ex.ImageSource(beetle),
    // The player: 3 frames x 4 directions (down, left, right, up), 64x64 each.
    PlayerImage: new ex.ImageSource(people),
    DirtForegroundImage: new ex.ImageSource(dirtFrontImageSrc),
    DirtBackgroundImage: new ex.ImageSource(dirtBackImageSrc),
    EventImage: new ex.ImageSource(event),
    // Sounds
    DigSound: new ex.Sound(groundDigWavSource, groundDigMp3Source),
    ClankSound: new ex.Sound(clankMp3Source, clankWavSource),
}

