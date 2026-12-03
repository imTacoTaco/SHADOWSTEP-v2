import type { StoryFrameKey } from '../game/story';
import anchorVaultImg from '../assets/images/story_anchor_vault_1796296728836.jpg';
import brokenChapelImg from '../assets/images/story_broken_chapel_1796296730019.jpg';
import dawn0215Img from '../assets/images/story_dawn_0215_1796296737175.jpg';
import fractureSkyImg from '../assets/images/story_fracture_sky_1796296729744.jpg';
import sovereignSummitImg from '../assets/images/story_sovereign_summit_1796296732078.jpg';
import subwayEchoImg from '../assets/images/story_subway_echo_1796296724898.jpg';

export const STORY_FRAME_ASSETS: Record<StoryFrameKey, string> = {
  fracture_sky: fractureSkyImg,
  subway_echo: subwayEchoImg,
  anchor_vault: anchorVaultImg,
  broken_chapel: brokenChapelImg,
  sovereign_summit: sovereignSummitImg,
  dawn_0215: dawn0215Img,
};
