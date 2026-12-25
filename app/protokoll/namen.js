// Bezeichnungen wie am Gerät und im Handbuch. Englische Allgemeinwörter (Off, No Amp ...) übersetzt später sprache/.
export const AMPS = ['American Blues', 'Modern Class A', 'Tweed Combo', 'Classic Clean', 'Brit. Blues', 'Brit. Class A',
  'Brit. Classic', 'Brit. Hi Gain', 'Rectified Hi Gain', 'Modern Hi Gain', 'Fuzz Box', 'Ultimate V-AMP', 'Drive V-AMP',
  'Crunch V-AMP', 'Clean V-AMP', 'Tube Preamp', 'And Deluxe', 'Custom Class A', 'Small Combo', 'Black Twin', 'And Custom',
  'Non Top Boost', 'Classic 50 W', 'Brit. Class A 15 W', 'Rectified Head', 'Savage Beast', 'Custom Hi Gain', 'Ultimate Plus',
  'Calif. Drive', 'Custom Drive', 'Calif. Clean', 'Custom Clean', 'No Amp'];
/** Amp-Nummer für Preamp Bypass (am Gerät TAP + TUNER). */
export const BYPASS = 32;
export const CABINETS = ['No Cabinet', '1 x 8" Vintage Tweed', '4 x 10" Vintage Bass', '4 x 10" V-AMP Custom',
  '1 x 12" Mid Combo', '1 x 12" Blackface', "1 x 12\" Brit '60", "1 x 12\" Deluxe '52", '2 x 12" Twin Combo',
  '2 x 12" US Class A', '2 x 12" V-AMP Custom', "2 x 12\" Brit '67", '4 x 12" Vintage 30', "4 x 12\" Standard '78",
  '4 x 12" Off Axis', '4 x 12" V-AMP Custom'];
/** Cabinet, das das Gerät zum Amp wählt (Handbuch Tab. 8.2). */
export const STANDARD_CABINET = [2, 9, 1, 8, 12, 11, 12, 12, 15, 15, 14, 15, 15, 15, 15, 0,
  2, 9, 1, 8, 12, 11, 13, 6, 15, 13, 15, 15, 4, 5, 4, 5, 0];
export const PRE_EFFEKTE = ['Off', 'Compressor', 'Auto Wah'];
export const MODULATIONEN = ['Rotary', 'Phaser', 'Tremolo', 'Mono Chorus', 'Stereo Chorus', 'Mono Flanger', 'Stereo Flanger'];
export const DELAYS = ['Delay', 'Echo', 'Ping Pong'];
export const REVERBS = ['Tiny Room', 'Small Room', 'Medium Room', 'Large Room', 'Ultra Room', 'Small Spring',
  'Medium Spring', 'Short Ambience', 'Long Ambience'];
export const EFFEKTTYPEN = ['Echo', 'Delay', 'Ping Pong', 'Phaser/Delay', 'Flanger/Delay 1', 'Flanger/Delay 2',
  'Chorus/Delay 1', 'Chorus/Delay 2', 'Chorus/Compressor', 'Compressor', 'Auto Wah', 'Phaser', 'Chorus', 'Flanger',
  'Tremolo', 'Rotary'];
/** Grundwerte [pre1, pre2, pre3, pre4] je Pre-Effekt, wie sie der V-AMP 2 beim Effekt-Wahlschalter lädt (gemessen). null = Werte bleiben stehen. */
export const PRE_GRUNDWERTE = [null, [66, 48, 64, 64], [55, 83, 71, 66]];
