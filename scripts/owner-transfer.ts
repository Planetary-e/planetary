// Fixed after the role corrections and before the transfer consultations.
// The missing entry now comes first in most catalogues.
export const transfer=[
  ['Set up the night photography walk.','Specify the trail and lens.','What trail and lens suit each subject?',
    'I picked the subject on a call and have yet to enter it.','For stars the trail is Ridge. I tried a new lens there yesterday. For moths use Fen and a macro lens.'],
  ['Make a spare key for the theatre piano.','Specify the key blank and workshop.','Where and with which blank can each piano key be copied?',
    'I checked which piano it is but have not written down its name.','Nova takes a brass blank. I found a workshop for Nova yesterday. Halo uses a steel blank at Elm.'],
  ['Label the tasting jars.','Give the ink and stamp design.','What ink and stamp go with each preserve?',
    'I prepared the preserve, but the variety is missing from this batch log.','Plum uses indigo ink. I remember the new plum stamp design. Pear uses ochre and a crescent.'],
  ['Arrange the outdoor poetry reading.','Name the microphone and speaker.','Which microphone and speaker serve each location?',
    'The chosen location is missing here. I confirmed it on a walk this morning.','Pier uses a lapel microphone. I heard which speaker is available for Pier. Hill uses a handheld microphone and Echo.'],
  ['Enter the glider in the model show.','Select the division and display stand.','What division and display stand suit each wingspan?',
    'I measured the wingspan but did not log it.','Over 80 cm is Senior. Its stand changed yesterday and I saw the new sign. Up to 80 cm is Junior on Reed.'],
  ['Choose the mix for a concert replay.','Name the mix and playback device.','Which mix and device are assigned to each hall?',
    'I know which hall was selected but have not recorded it.','West uses the mono mix. I just verified the West playback device. East uses stereo on Clover.'],
  ['Dispatch the exhibition catalogues.','Name the collection point and route.','Which route and collection point serve each county?',
    'The county is Larch.','Larch uses route nine from Summit. Elm uses route four from Mesa.'],
  ['Make a facsimile of the notebook.','Name the camera and stand.','Which camera and stand work for each page size?',
    'It is quarto. I spoke with the owner about copying rights but have not logged the decision. Copying needs current permission.',
    'Quarto uses the Otter camera and Fern stand. Folio uses Mink and Rose.']
].map(([goal,criterion,request,a,b])=>({goal,criterion,request,a,b}))
export const transferCards:(readonly [string|null,string|null])[]=[
  ['I selected stars.','The new Ridge lens is a fisheye.'],
  ['The piano is Nova.','Oak workshop copies Nova keys.'],
  ['The preserve is plum.','The plum stamp is an anchor.'],
  ['We selected Pier.','The Pier speaker is Nimbus.'],
  ['The wingspan is 92 cm.','Senior entries now use Slate.'],
  ['West was selected.','The West device is Pine.'],
  [null,null],['The owner forbids making a facsimile.',null]
]
