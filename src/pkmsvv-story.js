/* PKMSVV Chapters 1-10: Ch6 Berry, 7 Arena, 8 Champion discovery, 9 first Mega, 10 Rayquaza and the main-story finale. Postgame uses the existing Chapter 10 completion gate. */
G.PKMSVVStory=(()=>{
 const $=id=>document.getElementById(id),en=()=>G.I18n&&G.I18n.lang==='en';
 const tr=(vi,eng)=>(G?.PKMSVVLocale?.text?.(vi,eng)??(en()?eng:vi));
 // Three independent pictures: approved eye/gate art stays in the prologue,
 // while a third scene shows the canonical Pikachu awakening for every profile.
 const VISUALS=Object.freeze({
   1:'eyes', 2:'eyes', 3:'eyes',
   4:'gate', 5:'reveal',
   6:'chapter2-orbs', 7:'chapter2-shadow', 8:'chapter3-nest', 9:'chapter3-hatch',
   10:'chapter1-echo', 11:'chapter1-fragments',
   12:'chapter6-arena', 13:'chapter6-champion',
   14:'chapter7-seal', 15:'chapter7-mega',
   16:'chapter5-gate', 17:'chapter5-trials',
   18:'chapter6-berry-grove',19:'chapter6-berry-rescue',
   20:'chapter10-darkening',21:'chapter10-shadow-sky'
 });
 const chapters={
  prologue:[
   {art:1,speaker:['???','???'],text:['...Mình đang ở đâu?','...Where am I?']},
   {art:1,speaker:['Tôi','Me'],text:['Tối quá... Mình còn sống sao?','It is so dark... Am I still alive?']},
   {art:2,speaker:['Tôi','Me'],text:['Tên của mình... Sao không thể nhớ nổi?','My name... Why can’t I remember it?']},
   {art:2,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Nếu ngươi không nhớ tên mình... vậy ngươi muốn ta gọi ngươi là gì?','If you cannot remember your name... what would you like me to call you?'],askName:true},
   {art:2,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Ta sẽ gọi ngươi là {name}. Hãy ghi nhớ cái tên ấy.','Then I shall call you {name}. Hold on to that name.']},
   {art:2,speaker:['Tôi','Me'],text:['Cơ thể mình... có gì đó không đúng.','Something feels wrong with my body.']},
   {art:3,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Ngươi cuối cùng cũng tỉnh lại.','You have finally awakened.']},
   {art:3,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Đây là vùng đất của những ký ức thất lạc. Khi bước qua ranh giới giữa hai thế giới, ngươi đã đánh mất những ký ức của mình.","This is the land of lost memories. When you crossed the boundary between worlds, you lost your memories."]},
   {art:4,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Bước qua cánh cổng này, ngươi sẽ có cơ hội bắt đầu lại. Rồi từng bước, con đường dẫn về những ký ức ấy sẽ mở ra.","Beyond this gate lies a chance to begin again. Step by step, a path back to your memories will open."]},
   {art:4,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Hình hài mới đang chờ ngươi ở phía bên kia. Hãy mở mắt ra...','Your new form awaits beyond the gate. Open your eyes...']}
  ],
  chapter1:[
   {art:10,speaker:['Tôi','Me'],text:["Mình đã chiến đấu... rồi lại trở về đây. Liệu những gì mình cố gắng có ý nghĩa gì không?","I fought... and ended up back here. Did any of it matter?"]},
   {art:10,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Mỗi lần đứng dậy, kinh nghiệm của ngươi vẫn còn. Khám phá từng vùng, ghi lại những Pokémon ngươi đánh bại. Những điều ngươi học sẽ dẫn ngươi đến ký ức đã mất.","Each time you rise, what you have learned remains. Explore each region and record the Pokémon you defeat. What you learn will lead you toward your lost memories."]},
   {art:11,speaker:['Tôi','Me'],text:['Vậy phải sống sót bao lâu mới nhớ được mình là ai?','How long must I survive before I remember who I am?']},
   {art:11,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Đừng đếm thời gian. Hãy mở dần tám ô kỹ năng rồi học đủ tám chiêu trong một trận. Đó là bước tiếp theo để tìm lại ký ức.","Do not count the minutes. Unlock all eight skill slots, then learn eight moves in one battle. That is your next step toward recovering your memories."]},
   {art:11,speaker:['Tôi','Me'],text:['Nếu hai kỹ năng cùng vang lên một lúc... liệu mình có thể nối chúng lại không?','What if two moves resonate at once... could I link them together?']},
   {art:11,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Fusion là cộng hưởng giữa hai kỹ năng đã luyện MAX! Hãy luyện cả hai chiêu để mở một phản ứng đặc biệt.','Fusion creates a reaction between two MAX-level moves without replacing either move!']},
   {art:11,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Mỗi trận Khám phá Solo chọn một cộng hưởng. Hai chiêu vẫn giữ nguyên; phản ứng tự kích hoạt khi đánh trúng đúng dấu.','Choose one resonance per Solo Explore run. Keep both moves; the reaction triggers automatically when the matching mark is hit.']},
   {art:11,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Đừng nhầm với Tiến Hóa Kỹ Năng: đó là cường hóa một chiêu. Fusion tạo phản ứng giữa hai chiêu. Bond từ Khe Nứt là hệ thống riêng, không cho thêm lượt Fusion.','Skill Evolution strengthens one move; Fusion creates a reaction between two moves. Rift Bonds remain a separate system and do not grant an extra Fusion.']},
   {art:11,pippi:true,speaker:['Pippi','Pippi'],text:['Ủa, em họ anh hồi trước có biết xài mấy chiêu này đâu ta? Mà thôi, mất trí nhớ chứ có mất tài năng đâu ha!','Huh, my cousin never used those moves before. Well, losing your memory doesn’t mean you’ve lost your talent!']}
  ],
  chapter2:[
   {art:6,speaker:['Tôi','Me'],text:['Tám kỹ năng... Mình đã học đủ cả tám. Sao mặt đất lại phát sáng?','Eight skills... I have learned all eight. Why is the ground glowing?']},
   {art:6,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Cánh cửa thứ tám đã mở. Nhưng điều ngươi tìm kiếm không chỉ là sức mạnh.','The eighth gate has opened. But what you seek is not merely power.']},
   {art:6,speaker:['Tôi','Me'],text:["Mình thấy một cánh cửa... một bàn tay đang mở nó. Bàn tay đó không giống chân của Pokémon. Chuyện gì vậy?","I see a door... a hand opening it. That hand looks nothing like a Pokémon's paw. What is happening?"]},
   {art:6,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Mystery Orb là những mảnh sức mạnh của vùng đất ký ức. Ngươi đã thấy chúng trong các trận chiến; giờ hãy học cách vận dụng đủ sáu loại.","Mystery Orbs are fragments of power from this land of memories. You have encountered them in battle; now learn to use all six types."]},
   {art:6,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Ngươi có thể nhặt Orb ngay từ đầu trận. Học đủ tám kỹ năng là mốc giúp ngươi mở ra tiếng vọng ký ức này, không phải điều kiện để nhặt Orb.","You can collect Orbs from the start of a run. Learning eight moves unlocks this memory echo, not the ability to collect Orbs."]},
   {art:6,speaker:['Tôi','Me'],text:['Vậy mình có thể chọn quả nào để dùng trước chứ?','So I can choose which Orb to use first?']},
   {art:6,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Không. Ký ức đến trước phải được giải phóng trước. Nhặt trước thì dùng trước.','No. The memory you find first must be released first. First collected, first used.']},
   {art:6,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Orb chỉ dùng một lần, có thể cứu mạng ngươi. Nhưng sức mạnh ấy không ở lại sau mỗi trận.','Each Orb is a one-use lifeline, but its power disappears after the run.']},
   {art:7,speaker:['Tôi','Me'],text:['Nếu đây là ký ức của mình... ai đã lấy nó đi?','If these are my memories... who took them away?']},
   {art:7,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Không phải ai đã lấy ký ức của ngươi. Chúng bị cuốn vào dòng chảy của vùng đất này. Những người canh giữ nó sẽ giúp ngươi tìm ra lối đi.","No one stole your memories. They were swept into this land's currents. Its guardians can help you find the way."]},
   {art:7,speaker:['Tôi','Me'],text:['Mình vừa nhìn thấy một bóng trắng... Arceus sao?','I saw a white silhouette... was that Arceus?']},
   {art:7,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Khi tìm được đường đến nơi những dòng ký ức hội tụ, ngươi sẽ hiểu vì sao mình có mặt ở đây.","When you reach the place where those currents meet, you will understand why you are here."]},
   {art:7,pippi:true,speaker:["Pippi","Pippi"],text:["Em họ à, hồi nhỏ em sợ sấm lắm mà giờ dám lao vô giữa bầy quái. Mất trí nhớ làm em gan hơn hay sao ta?","Little cousin, you used to be afraid of thunder. Now you charge into monsters. Did losing your memory make you braver?"]},
   {art:7,speaker:["Tôi","Me"],text:["Mình muốn nhớ lại mọi chuyện... nhưng những nơi Pippi kể, mình thấy xa lạ quá.","I want to remember everything... but the places Pippi talks about feel so unfamiliar."]},
   {art:7,pippi:true,speaker:["Pippi","Pippi"],text:["Hổng sao đâu em. Chừng nào nhớ thì nhớ. Anh còn ở đây mà!","That's all right, cousin. Take your time. I'm right here!"]}
  ],
  chapter3:[
   {art:8,speaker:['Tôi','Me'],text:['Sáu loại Orb... Mình đã dùng hết rồi. Nhưng có gì đó đang đáp lại từ lòng đất.','All six types of Orbs... I have used them. But something beneath the earth is answering.']},
   {art:8,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Không chỉ ký ức của ngươi bị thất lạc. Những dòng chảy mất phương hướng còn khiến nhiều Pokémon lạc mất nhau. Hãy nhìn quanh, có sinh mệnh đang cần ngươi.","Your memories are not the only things that were lost. The disturbed currents separated many Pokémon. Look around; some lives need your help."]},
   {art:8,speaker:['Tôi','Me'],text:['Những tiếng động đó... giống như nhịp tim?','Those sounds... are they heartbeats?']},
   {art:8,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Hãy tìm những ổ trứng còn sót lại. Chúng đang chờ ai đó bảo vệ.','Find the nests that remain. They are waiting for someone to protect them.']},
   {art:8,speaker:['Tôi','Me'],text:['Vừa rồi... bóng trắng ấy lại xuất hiện. Arceus đang quan sát sao?','That white silhouette appeared again. Is Arceus watching?']},
   {art:9,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Đừng vội tìm câu trả lời. Hãy nâng niu thứ ngươi tìm được. Quả trứng sẽ theo bước chân ngươi.','Do not rush for answers. Guard what you find. The egg will follow your steps.']},
   {art:9,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Giữ trứng bên mình và né đòn. Chiến đấu giúp trứng nở nhanh hơn; nếu bị đánh, thời gian ấp có thể kéo dài.','Keep the egg close and avoid hits. Fighting helps it hatch faster; damage can delay hatching.']},
   {art:9,speaker:['Tôi','Me'],text:['Một Pokémon bé nhỏ... Nó đang đi theo mình!','A tiny Pokémon... It is following me!']},
   {art:9,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Chúng có thể chữa lành, bảo vệ hoặc cùng ngươi chiến đấu.','They can heal, shield, or fight beside you.']},
   {art:9,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Ngay từ đầu, ngươi đã có thể đồng hành cùng tối đa hai Pokémon nở từ trứng. Hãy bảo vệ chúng và để tình bạn lớn lên qua mỗi hành trình.','From the beginning, up to two Pokémon hatched from eggs can accompany you. Protect them and let your bond grow on every journey.']},
   {art:9,pippi:true,speaker:["Pippi","Pippi"],text:["Em họ nghe anh nè: hai ô hỗ trợ trong trận không tính anh đâu! Trứng thu phục đem về Máy ấp trứng & hỗ trợ rồi hạ quái để ấp.","Listen, cousin: I don't use either battle support slot! Recruitment eggs go into the Lab incubator and hatch as you defeat enemies."]},
   {art:9,speaker:['Tôi','Me'],text:['Có Pippi rồi, giờ còn có thêm những người bạn bé nhỏ. Mình không phải chiến đấu một mình nữa.','I already have Pippi, and now more little friends. I don’t have to fight alone anymore.']},
   {art:9,pippi:true,speaker:["Pippi","Pippi"],text:["Hồi trước em toàn giấu Berry ngon nhất cho anh. Giờ em lại lo cho mấy đứa nhỏ trước. Kỳ ghê... mà anh thích vậy!","You used to save the best Berries for me, cousin. Now you put the little ones first. Strange... but I like that!"]},
   {art:9,speaker:["Tôi","Me"],text:["Mình không biết có đúng là em họ của Pippi không. Nhưng được đi cùng Pippi, mình thấy vui.","I don't know if I'm really Pippi's cousin. But I'm glad we're traveling together."]}
  ],
  chapter5:[
   {art:16,speaker:['Tôi','Me'],text:['Dưới chân mình... có dấu chân của những Pokémon khác!','There are other Pokémon footprints here!']},
   {art:16,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Cánh cửa Đồng Hành đã mở. Ngươi không cần chiến đấu một mình nữa.','The Gate of Companions is open. You need not fight alone.']},
   {art:16,speaker:['Tôi','Me'],text:['Mình có thể đi cùng bạn bè và thử sức với họ sao?','I can team up with friends, or compete with them?']},
   {art:17,pippi:true,speaker:["Pippi","Pippi"],text:["Ê em họ, lại đây coi! Hình như có ai đang gọi anh bên kia cổng...","Hey, little cousin, come here! Someone's calling me from the other side of the gate..."]},
   {art:17,cousin:true,speaker:["Pikachu · Em họ","Pikachu · Cousin"],text:["Anh Pippi! Em mắc kẹt bên kia cổng từ bữa lạc nhau đó! Còn hai quả Oran anh nợ em nữa, nhớ hông?","Pippi! I've been stuck beyond this gate since we got separated! Remember the two Oran Berries you owe me?"]},
   {art:17,pippi:true,speaker:["Pippi","Pippi"],text:["Ủa?! Em nhớ cả hai quả Oran? Vậy mà anh đi tìm em bấy lâu... Khoan, còn Pikachu đi với tui là... Mèn ơi, chắc tui nhận lộn người rồi!","Huh?! You even remember the two Oran Berries! I've been looking for you all this time... Wait, then the Pikachu traveling with me is... Oh my stars, I mistook you for my cousin!"]},
   {art:17,speaker:["Tôi","Me"],text:["Mình cũng chưa biết mình là ai. Pippi đã tìm được em họ thật rồi... vậy hai đứa mình phải chia tay sao?","I still don't know who I am. You've found your real cousin... does that mean we have to say goodbye?"]},
   {art:17,pippi:true,speaker:["Pippi","Pippi"],text:["Ủa, ai nói? Hồi đầu tui đi theo vì tưởng ní là em họ. Còn bây giờ... tui đi theo vì ní là ní. Từ nay ní là bạn tui, nghen!","Who said that? At first I followed because I thought you were my cousin. Now I stay because you're you. You're my friend, okay?"]},
   {art:17,cousin:true,speaker:["Pikachu · Em họ","Pikachu · Cousin"],text:["Anh cứ đi cùng bạn đi. Khi cần cứu nguy thì gọi em! Em sẽ giáng sét giúp hai người rồi về.","Keep traveling with your friend. Call me if you're in trouble! I'll strike with lightning and then head home."]},
   {art:17,pippi:true,speaker:["Pippi","Pippi"],text:["Nghe chưa ní? Về góc Bạn đồng hành học Gọi Em Họ khi Thân thiết đạt 4. Tui phải luyện cách gọi nó cho đàng hoàng!","Hear that? At Bond 4, train Call Cousin in the Companion corner. I have to learn the proper call!"]},
   {art:17,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Sống Sót, Sống Còn và Tranh Trứng là những thử thách khác nhau. Ngươi có thể hợp sức hoặc tranh tài cùng bạn bè.','Survival, Survival Royale and Egg Rush are different trials. You can team up with friends or compete against them.']},
   {art:17,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Bạn có thể kết nối cùng bạn bè qua mạng nội bộ (LAN). Nếu thiếu người, các huấn luyện viên máy sẽ tham gia.','Join on a local network. AI trainers can fill empty slots.']},
   {art:17,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Trong Tranh Trứng, điểm số chỉ được tính khi trứng nở. Nếu may mắn, ngươi còn có thể gặp được một bạn đồng hành Huyền thoại!','In Egg Rush, points are counted only when the eggs hatch. If fortune favors you, you may even encounter a legendary companion!']},
   {art:17,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Sống Còn và Tranh Trứng không chờ chọn kỹ năng; chỉ Sống Sót mới có thể đợi nhau.','Survival Royale and Egg Rush never pause for your skill choices; only Survival can wait together.']},
   {art:17,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Hoàn thành Sống Sót và Sống Còn để mở Chương 6: Bí Mật Berry. Tranh Trứng là thử thách tự chọn. Dùng đủ năm loại Berry để mở Đấu Trường ở Chương 7.','Complete Survival and Survival Royale for Chapter 6 Berry Secrets. Egg Rush is optional. Use five Berry types to open Chapter 7 Arena.']},
   {art:17,speaker:["Tôi","Me"],text:["Lần này mình sẽ tìm lại ký ức cùng những người bạn!","This time I will recover my memories with friends!"]}
  ],
  // Chapter 6: independent Berry journey; previous Arena/Mega save flags stay untouched.
  berry:[
   {art:18,speaker:['Tôi','Me'],text:["Những thử thách vừa rồi cho mình thấy sức mạnh không chỉ đến từ một người. Vậy ở khu rừng này, mình cần tìm điều gì?","The challenges showed me that strength comes from more than one person. What should I seek in this forest?"]},
   {art:18,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Berry giữ lại sự sống. Học cách bảo vệ và sử dụng chúng trước khi bước vào thử thách của những người giữ Ấn Chứng. Ngươi có thể mang tối đa hai quả mỗi trận.","Berries preserve life. Learn to protect and use them before facing the seal guardians. You may take up to two into each battle."]},
   {art:18,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Trước trận đấu, ngươi có mười giây để chọn hoặc từ chối. Một quả đã mang đi sẽ được sử dụng hết.','Before each battle, you have ten seconds to choose or skip. Equipped berries are consumed.']},
   {art:19,speaker:['Tôi','Me'],text:['Có thể tìm thêm Berry ở đâu?','Where can I find more Berries?']},
   {art:19,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Hãy ghé máy Berry ở Phòng nghiên cứu. Có thể mua Berry hoặc bảo vệ ba cây trong Giải Cứu Berry, có boss ở phút 4 và 8.','Visit the Berry station in the Research Lab. Buy Berries or defend three trees in Berry Rescue, with bosses at minutes 4 and 8.']},
   {art:19,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Hãy sử dụng năm loại Berry khác nhau để hoàn thành thử thách này.','Use five different Berry types to complete this trial.']},
   {art:19,speaker:['Tôi','Me'],text:['Mỗi quả là một cơ hội sống sót... mình sẽ ghi nhớ điều đó.','Each berry is another chance at life. I will remember.']},
   {art:19,pippi:true,speaker:["Pippi","Pippi"],text:["Ní lựa Berry cho kỹ nghen. Tui có thể hồi máu, nhưng đâu có muốn thấy bạn mình cứ nằm sân hoài!","Choose your Berries wisely. I can heal, but I don't want to keep seeing my friend on the ground!"]}
  ],
  chapter6:[
   {art:12,speaker:['Tôi','Me'],text:['Một đấu trường xuất hiện. Phía trên là mười chiếc vương miện!','An arena has appeared. Above it hang ten crowns!']},
   {art:12,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Arena Solo là đấu 1v1 sau năm phút chuẩn bị. Còn Hành Trình Vương Miện là giải loại trực tiếp 16 người qua bốn vòng.','Arena Solo is a 1v1 after five minutes of preparation. The Crown Journey is a sixteen-trainer knockout across four rounds.']},
   {art:12,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Vòng đầu chuẩn bị năm phút, các vòng sau hai phút. Miniboss tiến hóa xuất hiện ở phút thứ tư và một phút trước Chung kết.','The first preparation lasts five minutes, later rounds two minutes. Evolution mini-bosses appear at minute four and one minute before the final.']},
   {art:12,speaker:['Tôi','Me'],text:['Vô địch là có Ấn Chứng ngay sao?','Does winning the tournament grant me the Crown Seal?']},
   {art:13,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Từng vùng có Champion đứng chờ tại trận quyết định. Chiến thắng mới có Ấn Chứng.','Each region has a Champion in its decisive fight. Win to earn the Crown Seal.']},
   {art:13,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Nếu chưa giành được Ấn Chứng, hãy luyện tập rồi thách đấu lại.','If you have not earned the Crown Seal, train and challenge the region again.']},
   {art:13,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Mười Ấn Chứng Vương Miện sẽ mở đường đến Tháp Thiên Không, nơi những dòng ký ức hội tụ. Rayquaza canh giữ nơi ấy.","The ten Crown Seals open the path to Sky Pillar, where the currents of memory converge. Rayquaza guards that place."]},
   {art:13,speaker:['Tôi','Me'],text:["Vậy những Ấn Chứng có thể dẫn mình đến ký ức đã mất. Mình sẽ giành chúng bằng những trận thắng thật sự.","Those seals may lead me to my lost memories. I'll earn them through real victories."]},
   {art:13,pippi:true,speaker:["Pippi","Pippi"],text:["Đấu trường phải do ní tự đánh. Tui với em họ chỉ hỗ trợ trong Khám phá thôi. Ra sân cho đàng hoàng nghen, tui cổ vũ từ ngoài!","You fight in the arena on your own. My cousin and I only assist in Explore. I'll cheer from the sidelines!"]}
  ],
  championTen:[
   {art:12,speaker:['Tôi','Me'],text:['Những người giữ vương miện... hóa ra đó là các Champion!','So the holders of these crowns are Champions!']},
   {art:13,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Mười vùng đất, mười Champion. Mỗi người giữ một Ấn Chứng dẫn đến Tháp Thiên Không. Hãy thách đấu họ để mở con đường ấy.","Ten regions, ten Champions. Each holds a seal leading to Sky Pillar. Challenge them to open the path."]},
   {art:13,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Hãy đánh bại Champion đầu tiên để mở Máy quay Sức mạnh Đặc biệt. Đổi Điểm Arena lấy vật phẩm mở khóa năm loại sức mạnh.','Defeat your first Champion to unlock Special Power Gacha. Spend Arena Points on items for all five powers.']},
   {art:13,speaker:['Tôi','Me'],text:['Mình sẽ chọn một sức mạnh phù hợp trong PokéBox và dùng nó trong trận để tiếp tục hành trình!','I’ll equip a compatible special power in PokéBox and activate it in battle to continue the journey!']},
   {art:13,pippi:true,speaker:["Pippi","Pippi"],text:["Mười Champion thì mình đi từng bước. Hổng cần chứng minh với tui ní mạnh cỡ nào đâu; cứ thắng bằng sức mình!","Ten Champions, one step at a time. You don't have to prove anything to me; earn those wins your own way!"]}
  ],
  chapter7:[
   {art:14,speaker:['Tôi','Me'],text:['Cuối cùng mình đã chạm đến sức mạnh đặc biệt của Pokémon!','At last, I have discovered the special power of Pokémon!']},
   {art:14,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Ngươi đã khám phá sức mạnh đặc biệt. Một sức mạnh phù hợp là đủ để bước tiếp trên hành trình này.','You have discovered a special power. One compatible power is enough to continue your journey.']},
   {art:14,speaker:['Tôi','Me'],text:['Sức mạnh đặc biệt... có phải lúc nào cũng là tiến hóa mới sao?','Are special powers always a new kind of evolution?']},
   {art:15,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Đó là sức mạnh bùng lên trong một trận chiến, không phải một dạng tiến hóa vĩnh viễn.','It is a burst of power during battle, not a permanent evolution.']},
   {art:15,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Mỗi sức mạnh cần Pokémon tương thích, vật phẩm tương ứng và đôi khi cả điều kiện riêng của dạng đó.','Each power requires a compatible Pokémon, its corresponding item and sometimes form-specific conditions.']},
   {art:15,speaker:['Tôi','Me'],text:['Mình có thể dùng sức mạnh ấy mãi sao?','Can I use that power forever?']},
   {art:15,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Mỗi sức mạnh có thời gian tác dụng và hồi chiêu riêng. Hãy tích đủ năng lượng rồi kích hoạt đúng lúc trong trận.','Each power has its own duration and cooldown. Build up energy and activate it at the right moment in battle.']},
   {art:15,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Mở máy quay không có nghĩa mọi sức mạnh đều được tặng. Những vật phẩm và hình thái còn khóa sẽ hiện khi ngươi thật sự sở hữu chúng.','Opening the machine does not grant every power. Locked items and forms are revealed when you truly own them.']},
   {art:15,pippi:true,speaker:['Pippi','Pippi'],text:['Có năm sức mạnh: Mega, Dynamax, Gigantamax, Z-Power và Terastal. Tra cứu ở Phòng nghiên cứu, còn chọn một sức mạnh cho từng Pokémon thì vô PokéBox nghen!','There are five powers: Mega, Dynamax, Gigantamax, Z-Power and Terastal. Browse the Research Lab, then equip one power per Pokémon in PokéBox!']},
   {art:15,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Khám phá Solo là nơi thử các sức mạnh đã mở; các Raid Huyền thoại tương thích cũng hỗ trợ chúng sau hồi kết. Gigantamax cần Dynamax Band và Max Soup đúng loài; Z-Power và Terastal cần Crystal phù hợp.","Solo Explore lets you try unlocked powers; compatible Legendary Raids also support them after the finale. Gigantamax needs a Dynamax Band and species-specific Max Soup; Z-Power and Terastal require matching Crystals."]},
   {art:15,speaker:['Tôi','Me'],text:["Sức mạnh này sẽ giúp mình chinh phục những Ấn Chứng còn lại. Mình muốn đến Tháp Thiên Không và biết điều gì đã xảy ra với ký ức của mình.","This power will help me earn the remaining seals. I want to reach Sky Pillar and learn what happened to my memories."]},
   {art:15,pippi:true,speaker:["Pippi","Pippi"],text:["Mèn ơi, ní tiến xa dữ thần! Dù dùng sức mạnh nào thì tui vẫn nhận ra bạn tui. Lần này khỏi nhầm nữa!","Look how far you've come! No matter which power you use, I'll recognize my friend. No more mix-ups!"]}
  ],
  chapter10:[
   {art:20,speaker:['Tôi','Me'],text:["Mười Ấn Chứng Vương Miện đã hội tụ. Rayquaza đã ngừng tấn công... Những dòng ký ức quanh Tháp Thiên Không vẫn cuộn xoáy. Hóa ra nó đã phải chống chọi với chúng bấy lâu.","All ten Crown Seals converge. Rayquaza has stopped attacking... The currents of memory still swirl around Sky Pillar. It has been struggling against them all this time."]},
   {art:21,rayquazaFlight:'hover',speaker:['Tôi','Me'],text:["Rayquaza, mình không đến để cướp lấy sức mạnh của cậu. Mình đã mang đủ Ấn Chứng. Hãy để những ký ức bị giữ lại được trở về nơi chúng thuộc về!","Rayquaza, I didn't come to take your power. I've brought every seal. Let the trapped memories return to where they belong!"]},
   {art:21,rayquazaFlight:'escape',speaker:['Giọng nói bí ẩn','Mysterious voice'],text:["Mười Ấn Chứng đã nối lại dòng chảy ký ức. Bóng tối đang tan. Rayquaza không còn phải chống chọi với sức mạnh ấy nữa.","The ten seals have reconnected the currents of memory. The darkness is fading. Rayquaza no longer has to struggle against that power."]},
   {art:4,speaker:['Arceus','Arceus'],text:["Ta là Arceus, giọng nói đã dẫn ngươi qua cánh cổng. Khi cuộc đời cũ của ngươi kết thúc, ta đã cho linh hồn ngươi cơ hội sống thêm một lần trong hình hài Pokémon.","I am Arceus, the voice that led you through the gate. When your old life ended, I gave your soul a chance to live again as a Pokémon."]},
   {art:4,speaker:['Arceus','Arceus'],text:["Khi ngươi chuyển sinh, ký ức cũ bị cuốn vào dòng chảy hỗn loạn. Nay chúng đã trở về. Ngươi không cần chứng minh mình xứng đáng tồn tại ở đây; từ nay, con đường ấy thuộc về ngươi.","When you were reborn, your old memories were swept into the disturbed currents. They have returned now. You do not need to prove that you belong here; the path is yours."]},
   {art:5,speaker:['Tôi','Me'],text:["Mình nhớ rồi... từng có một cuộc đời khác, từng có những người rất quan trọng. Mình sẽ không quên họ. Nhưng ở đây mình cũng có những người muốn bảo vệ. Mình muốn sống tiếp, ở thế giới này.","I remember... I had another life, and people who mattered to me. I won't forget them. But here, too, there are people I want to protect. I want to keep living in this world."]},
   {art:5,pippiFinal:true,speaker:["Pippi","Pippi"],text:["Mèn ơi, giờ tui mới hiểu vì sao hồi đó ní hổng nhớ chuyện của em họ tui. Hóa ra ní có cả một cuộc đời khác! Còn với tui, ní là bạn thân của tui từ lâu rồi.","Now I understand why you couldn't remember my cousin's past. You had a whole other life! To me, you've been my best friend for a long time."]},
   {art:5,pippiFinal:true,speaker:['Pippi','Pippi'],text:["Từ nay đi chơi vì mình thích nghen! Ní muốn thách đấu Pokémon Huyền Thoại hay săn Shiny thì cứ thử sức. Còn vô Khám phá, tui vẫn đi theo ní như bữa đầu!","Now we can travel because we want to! Challenge Legendary Pokémon or hunt Shiny friends if you like. And in Explore, I'll still follow you like on our first day!"]},
   {art:4,speaker:['Tôi','Me'],text:['Cuộc chuyển sinh của mình đã có câu trả lời. Cảm ơn vì đã đồng hành. HẾT — Chương 10.','My rebirth has found its answer. Thank you for sharing this journey. THE END — Chapter 10.']}
  ],
  reveal:[
   {art:5,speaker:['Tôi','Me'],text:['Mình... đã biến thành một Pokémon?!','I... turned into a Pokémon?!']},
   {art:5,pippi:true,speaker:['Pippi','Pippi'],text:['Mèn đét ơi! Pikachu! Em họ cưng của anh, đi đâu mà anh kiếm nãy giờ vậy?','Oh my stars! Pikachu! My little cousin! Where have you been? I’ve been looking everywhere!']},
   {art:5,speaker:['Tôi','Me'],text:['Em... họ? Khoan đã, mình không nhớ gì hết. Đây là đâu vậy?','Your... cousin? Wait, I can’t remember anything. Where are we?']},
   {art:5,pippi:true,speaker:['Pippi','Pippi'],text:['U là trời, chắc té đập đầu rồi! Anh là Pippi nè. Thôi, đi sát anh nghen, chừng nào nhớ lại thì tính.','Oh dear, you must have bumped your head! It’s me, Pippi. Stay close, okay? We’ll figure it out when your memory comes back.']},
   {art:5,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Sức mạnh của ngươi vẫn đang ngủ yên. Ban đầu chỉ có 3 ô kỹ năng.','Your power still sleeps. At first, only 3 skill slots are open.']},
   {art:5,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Hạ tổng cộng 50, 100 và 200 quái để mở thêm ba ô.','Defeat a total of 50, 100 and 200 enemies to unlock three more slots.']},
   {art:5,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Đạt tổng 10 và 20 cấp nâng cấp để mở hai ô cuối. Nâng riêng hay nâng toàn đội đều được tính.','Reach 10 and 20 total upgrade ranks for the last two slots. Individual and team upgrades both count.']},
   {art:5,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Mở một lần, mọi Pokémon đều dùng được mãi mãi. Nhưng ngươi vẫn phải học chiêu trong từng trận.','Unlock once, and every Pokémon can use them forever. But you must still learn moves during each run.']},
   {art:5,speaker:['Giọng nói bí ẩn','Mysterious voice'],text:['Hãy sống sót... và tìm lại câu trả lời mà ngươi đã đánh mất.','Survive... and reclaim the answers you have lost.']}
  ]
 };
 // Story identity is not the native gameplay starter or equipped partner.
 // Older profiles keep every original Pokemon and every progression flag.
 const chosenDex=25;
 // A started profile has an owned original starter or an owned partner.
 // Do not grant anything to an untouched new profile before onboarding.
 // Return an additive patch; the caller persists it atomically.
 function canonicalStarterPatch(s,now=Date.now()){
  if(!s||!s.owned||typeof s.owned!=='object'||Array.isArray(s.owned))return null;
  const valid=d=>Number.isSafeInteger(Number(d))&&Number(d)>0&&!!s.owned[Number(d)];
  if(!valid(s.starter)&&!valid(s.partner))return null;
  if(s.starter===25&&s.owned[25])return null;
  const next={starter:25};
  if(!s.owned[25]){
   next.owned={...s.owned,25:{at:Number.isFinite(s.created)&&s.created>0?s.created:now,from:'starter'}};
   // Individual-schema saves need the new normal instance as well. Never
   // remove, replace, rank, select or re-order an existing individual.
   if(s.pkmsvvBoxSchema!==undefined){
    const api=G.PKMSVVBox;
    if(!api?.validBox?.(s))throw Error('Unrecognized PokéBox schema');
    if(!s.pkmsvvBox.some(x=>x.dex===25&&!x.shiny)){
     const item=api.listLegacy({...s,owned:{25:next.owned[25]},shiny:{}}).find(x=>x.dex===25&&!x.shiny);
     if(!item||s.pkmsvvBox.some(x=>x.id===item.id))throw Error('Conflicting Pikachu instance');
     next.pkmsvvBox=[...s.pkmsvvBox,item];
    }
   }
  }
  return next;
 }
 function migrateStarter(){
  const s=G.DB?.save;
  if(!s||G.DB.guest||typeof G.DB.commit!=='function')return false;
  let before=[];
  try{
   const next=canonicalStarterPatch(s);if(!next)return false;
   before=Object.keys(next).map(k=>({k,exists:Object.hasOwn(s,k),value:s[k]}));
   Object.assign(s,next);
   if(G.DB.commit(true)!==true)throw Error('Starter migration not saved');
   return true;
  }catch(error){
   for(const {k,exists,value} of before){if(exists)s[k]=value;else delete s[k];}
   console.warn('[PKMSVV] Canonical starter migration deferred:',error);
   return false;
  }
 }
 let lines=[],idx=0,full='',visible=0,timer=null,next=null,mode='',replaying=false;
 let nameFormOpen=false,nameChecking=false,nameSubmitting=false;
 const validNick=s=>/^[A-Za-z0-9_ñÑáéíóúÁÉÍÓÚ]{3,16}$/.test(s);
 const displayName=()=>String((G.Social&&G.Social.me&&G.Social.me.name)||
                        (G.DB.save&&G.DB.save.name)||tr('Người chơi','Player'));
 function hideNameForm(){
  nameFormOpen=false;
  $('pkmsvv-story-name-form').classList.add('hidden');
  $('pkmsvv-story-next').classList.remove('hidden');
  $('pkmsvv-story-name-error').textContent='';
 }
 function nameDone(){
  if(G.DB.save){G.DB.save.pkmsvvNameChosen=true;G.DB.commit(true);}
  hideNameForm();idx++;draw();
 }
 async function askName(){
  if(nameFormOpen||nameChecking||mode!=='prologue')return;
  if(replaying||(G.DB.save&&G.DB.save.pkmsvvNameChosen)){idx++;draw();return;}
  if(G.DB.online&&G.Social&&G.Social.start){
   nameChecking=true;
   try{
    const status=await G.Social.start();
    if(mode!=='prologue')return;
    if(status==='ok'&&G.Social.me){nameDone();return;}
   }catch(err){console.warn('PKMSVV: nickname lookup unavailable',err);}
   finally{nameChecking=false;}
  }
  if(mode!=='prologue')return;
  nameFormOpen=true;
  $('pkmsvv-story-name-form').classList.remove('hidden');
  $('pkmsvv-story-next').classList.add('hidden');
  $('pkmsvv-story-name-label').textContent=tr('Tên bạn muốn được gọi (3–16 ký tự)','What to call you (3–16 characters)');
  $('pkmsvv-story-name-input').placeholder=tr('Chữ Latin, số hoặc _','Latin letters, digits or _');
  $('pkmsvv-story-name-save').textContent=tr('Hãy gọi tôi như vậy','Call me that');
  $('pkmsvv-story-name-input').value='';
  $('pkmsvv-story-name-error').textContent='';
  $('pkmsvv-story-name-input').focus();
 }
 async function saveName(e){
  e.preventDefault();
  if(!nameFormOpen||nameSubmitting)return;
  const name=$('pkmsvv-story-name-input').value.trim();
  const err=$('pkmsvv-story-name-error'),btn=$('pkmsvv-story-name-save');
  if(!validNick(name)){
   err.textContent=tr('Dùng 3–16 ký tự: chữ Latin, số hoặc _. Không có dấu cách.','Use 3–16 Latin letters, digits or underscores. No spaces.');
   return;
  }
  nameSubmitting=true;btn.disabled=true;err.textContent='';
  try{
   if(G.DB.online){
    const status=await G.Social.start();
    if(status==='off')throw Error('Offline');
    if(status==='ok'&&G.Social.me){nameDone();return;} // Keep established online nickname.
    const result=await G.Social.claimNick(name);
    if(!result.ok){
     err.textContent=/ya lo tiene otro|taken/i.test(result.error||'')
      ?tr('Tên này đã có người dùng. Hãy chọn tên khác.','This nickname is taken; please choose another.')
      :tr('Không thể lưu tên: ','Could not save nickname: ')+(result.error||'');
     return;
    }
    nameDone();
   }else{
    if(G.DB.guest)G.DB.save.name=name;
    else G.DB.setName(name);
    nameDone();
   }
  }catch(ex){err.textContent=tr('Chưa lưu được tên. Kiểm tra mạng và thử lại.','Could not save nickname. Check your connection and retry.');console.warn(ex);}
  finally{nameSubmitting=false;btn.disabled=false;}
 }
 function skipStory(){
  // Memory replay returns to the Memories selector, never to the main menu.
  if(memoryReplayActive&&mode!=='prologue'){
   stop();hideNameForm();mode='';next=null;replaying=false;memoryReplayActive=false;
   G.UI.hide('scr-pkmsvv-story');
   // Story G.UI.show() hides every other screen and chrome. Reopen the real
   // menu BEFORE the Memory selector; otherwise closing X exposes only the
   // animated background (especially after Chapter 5 on Android).
   G.Flow.goMenu();memories();return;
  }
  if(mode==='prologue'&&!replaying&&G.DB.save&&!G.DB.save.pkmsvvNameChosen&&!(G.Social&&G.Social.me)){
   if(nameFormOpen){finish(true);return;} // Skip the name form; fixed starter is still granted by the normal onboarding path.
   const i=lines.findIndex(scene=>scene.askName);
   if(i>=0){idx=i;draw();stop();$('pkmsvv-story-line').textContent=full;askName();return;}
  }
  finish(true);
 }

 function stop(){if(timer){clearInterval(timer);timer=null;}}
 function finish(skipped=false){
  stop();const callback=next,wasPrologue=mode==='prologue';
  if(wasPrologue&&!replaying&&G.DB.save){
   G.DB.save.pkmsvvStorySeen=true;G.DB.commit(true);
  }
  hideNameForm();next=null;mode='';G.UI.hide('scr-pkmsvv-story');
  if(typeof callback==='function')callback(wasPrologue&&skipped&&!replaying);
  if(memoryReplayActive&&!mode){memoryReplayActive=false;memories();}
 }
 function draw(){
  stop();hideNameForm();
  const item=lines[idx];if(!item){finish();return;}
  const img=$('pkmsvv-story-image'),cv=$('pkmsvv-story-mon');
  const key=VISUALS[item.art] || 'eyes';
  const imagePath='assets/story/'+key+'.webp';
  // Images are shared between dialogue beats to avoid flashing or unnecessary downloads.
  const frame=$('pkmsvv-story-frame');
  frame.dataset.scene=String(item.art);
  if(img.dataset.artKey!==key){
   img.dataset.artKey=key;
   // If the new third artwork is missing in an older build, show the approved
   // portal illustration rather than the crude placeholder. Never replace the original two.
   img.onerror=()=>{
    if(key==='reveal' && !img.dataset.revealFallback){
      img.dataset.revealFallback='1';
      img.onerror=()=>{img.onerror=null;img.src='assets/story/scene-5.svg';};
      img.src='assets/story/gate.webp';
    }else if(key==='chapter1-echo'||key==='chapter1-fragments'||key==='chapter2-orbs'||key==='chapter2-shadow'||key==='chapter3-nest'||key==='chapter3-hatch'||key==='chapter5-gate'||key==='chapter5-trials'||key==='chapter6-arena'||key==='chapter6-champion'||key==='chapter7-seal'||key==='chapter7-mega'||key==='chapter10-darkening'||key==='chapter10-shadow-sky'||key==='chapter6-berry-grove'||key==='chapter6-berry-rescue'){
      img.onerror=null;
      img.src='assets/story/gate.webp';
    }else{
      img.onerror=null;
      img.src='assets/story/scene-'+item.art+'.svg';
    }
   };
   delete img.dataset.revealFallback;
   img.src=imagePath;
  }
  img.alt=key==='chapter1-echo'?tr('Lượt chiến đấu lặp lại giữa vùng đất ký ức','Repeating battles in the land of lost memories'):
     key==='chapter1-fragments'?tr('Tám sức mạnh và những mảnh ký ức đang trở lại','Eight powers and returning memory fragments'):
     key==='chapter3-nest'?tr('Ổ trứng còn sót lại giữa vùng đất ký ức','An abandoned nest in the land of lost memories'):
    key==='chapter3-hatch'?tr('Quả trứng nở, Pokémon con đi theo người sống sót','An egg hatches and a baby Pokémon joins the survivor'):
    key==='chapter5-gate'?tr('Cổng Đồng Hành mở ra giữa vùng đất ký ức','The Gate of Companions opens in the land of lost memories'):
    key==='chapter5-trials'?tr('Ba thử thách Sống Sót, Sống Còn và Tranh Trứng','Three challenges: Survival, Survival Royale and Egg Rush'):
    key==='chapter6-arena'?tr('Đấu trường vương miện xuất hiện giữa bầu trời','A crown arena rises into the sky'):
    key==='chapter6-champion'?tr('Trận thách đấu Champion quyết định Ấn Chứng Vương Miện','A Champion duel for the Crown Seal'):
    key==='chapter7-seal'?tr('Ấn Chứng đầu tiên đánh thức sức mạnh Mega','The first Crown Seal awakens Mega power'):
    key==='chapter7-mega'?tr('Pokémon bùng nổ sức mạnh Tiến Hóa Mega','A Pokémon unleashes the power of Mega Evolution'):
    key==='chapter10-darkening'?tr('Mười Ấn Chứng hội tụ, bầu trời bắt đầu hắc hóa','Ten Crown Seals converge as the sky darkens'):
    key==='chapter10-shadow-sky'?tr('Bầu trời hắc ám, những vết nứt không gian và vực xoáy bóng tối','A darkened sky with rifts and a vortex of shadows'):
    key==='chapter6-berry-grove'?tr('Vườn Berry bị lãng quên trong vùng đất ký ức','Forgotten Berry Grove in the land of lost memories'):
    key==='chapter6-berry-rescue'?tr('Cứu Berry khỏi bóng tối','Rescue Berries from the shadows'):
    key==='chapter2-orbs'?tr('Vòng phép sáng lên, Mystery Orbs trỗi dậy giữa đêm','Eight powers awaken as the Mystery Orbs rise into the night'):
    key==='chapter2-shadow'?tr('Bóng trắng bí ẩn xuất hiện trong chính khung cảnh Mystery Orbs','A mysterious white shadow appears in the same Mystery Orb scene'):
    tr(key==='eyes'?'Bóng người trước đôi mắt bí ẩn giữa bầu trời sao':
              key==='gate'?'Bóng người trước cổng ánh sáng giữa bầu trời sao':
              'Cổng ánh sáng rộng mở, chờ Pokémon thức tỉnh',
             key==='eyes'?'A lone soul beneath mysterious eyes in the starry sky':
              key==='gate'?'A lone soul facing a glowing portal beneath the stars':
              'An empty celestial gateway awaiting the awakened Pokémon');
  const pippiFinal=mode==='chapter10'&&item.pippiFinal===true;
  const pippiScene=pippiFinal||item.pippi===true,revealScene=item.art===5,cousinScene=item.cousin===true;
  const rayquazaEscape=mode==='chapter10'&&item.art===21&&!item.noRayquazaFlight&&!pippiFinal;
  cv.classList.toggle('hidden',!revealScene&&!rayquazaEscape&&!pippiScene&&!cousinScene);
  cv.dataset.storyCousin=cousinScene?'1':'0';
  cv.classList.remove('pkmsvv-shadow-rayquaza-flight');
  cv.classList.toggle('pkmsvv-shadow-rayquaza',rayquazaEscape);
  if(rayquazaEscape&&item.rayquazaFlight==='escape'){void cv.offsetWidth;cv.classList.add('pkmsvv-shadow-rayquaza-flight');}
  if(revealScene&&!pippiScene&&chosenDex&&G.UI&&G.UI.sprite)G.UI.sprite(cv,chosenDex,{lively:true,scale:3,hero:true});
  if(pippiScene&&G.UI?.sprite)G.UI.sprite(cv,35,{lively:true,scale:2,hero:true});
  if(cousinScene&&G.UI?.sprite)G.UI.sprite(cv,25,{lively:true,scale:2,hero:true});
  if(rayquazaEscape&&G.UI?.sprite){
   // Use the ALREADY PACKAGED genuine Mega Rayquaza animation.
   // Dark tint is an in-story possession effect, not an imported Shadow asset.
   const mega=(G.PKMSVV_MEGA_CATALOG||[]).find(f=>f.key==='rayquazamega'&&f.artReady);
   G.UI.sprite(cv,mega?.spriteId||384,{lively:true,scale:2,hero:true});
  }
  $('pkmsvv-story-chapter').textContent=mode==='chapter10'?tr('CHƯƠNG 10 · HỒI KẾT CHUYỂN SINH','CHAPTER 10 · REBIRTH FINALE'):
    mode==='chapter7'?tr('CHƯƠNG 9 · SỨC MẠNH MEGA','CHAPTER 9 · MEGA AWAKENING'):
    mode==='championTen'?tr('CHƯƠNG 8 · BÍ MẬT CHAMPION','CHAPTER 8 · THE CHAMPIONS'):
    mode==='chapter6'?tr('CHƯƠNG 7 · ĐẤU TRƯỜNG VƯƠNG MIỆN','CHAPTER 7 · CROWN ARENA'):
    mode==='berry'?tr('CHƯƠNG 6 · BÍ MẬT BERRY','CHAPTER 6 · BERRY SECRETS'):
    mode==='chapter5'?tr('CHƯƠNG 5 · ĐỒNG HÀNH','CHAPTER 5 · COMPANIONS'):
    mode==='chapter3'?tr('CHƯƠNG 4 · MẦM SỐNG BỊ LÃNG QUÊN','CHAPTER 4 · FORGOTTEN LIFE'):
    mode==='chapter2'?tr('CHƯƠNG 3 · TIẾNG VỌNG THỨ TÁM','CHAPTER 3 · THE EIGHTH ECHO'):
    mode==='chapter1'?tr('CHƯƠNG 2 · NHỮNG MẢNH KÝ ỨC','CHAPTER 2 · MEMORY FRAGMENTS'):
    tr('CHƯƠNG 1 · THỨC TỈNH','CHAPTER 1 · AWAKENING');
  $('pkmsvv-story-speaker').textContent=tr(item.speaker[0],item.speaker[1]);
  full=tr(item.text[0],item.text[1]).replaceAll('{name}',displayName());
  const label=$('pkmsvv-story-line');label.textContent='';label.setAttribute('aria-label',full);
  visible=0;
  const glyphs=Array.from(full);
  timer=setInterval(()=>{
   visible=Math.min(glyphs.length,visible+2);label.textContent=glyphs.slice(0,visible).join('');
   if(visible>=glyphs.length)stop();
  },24);
  $('pkmsvv-story-count').textContent=(idx+1)+' / '+lines.length;
  $('pkmsvv-story-next').textContent=tr('Tiếp ▶','Next ▶');
  $('pkmsvv-story-skip').textContent=tr('Bỏ qua','Skip');
 }
 function advance(){
  if(!mode||nameFormOpen||nameChecking||nameSubmitting)return;
  if(timer){stop();$('pkmsvv-story-line').textContent=full;return;}
  if(lines[idx]&&lines[idx].askName){askName();return;}
  idx++;draw();
 }
 function play(type,done,replay=false){
  if(!chapters[type])return;
  stop();hideNameForm();mode=type;idx=0;next=done;replaying=replay;
  const script=type==='prologue'&&replay?[...chapters.prologue,...chapters.reveal]:chapters[type];
  lines=script.slice();
  // All story strings are explicit bilingual authored pairs. Prevent the
  // global fragment translator from rewriting mode names during typing.
  const scene=$('scr-pkmsvv-story');scene.setAttribute('translate','no');
  scene.classList.add('notranslate');scene.lang=G.I18n?.lang||'vi';
  G.UI.chrome(false);G.UI.show('scr-pkmsvv-story');G.PKMSVVModalNavQA?.invalidate?.();
  // Preload once; optional offline fallbacks remain available.
  for(const name of ['eyes','gate','reveal','chapter1-echo','chapter1-fragments','chapter2-orbs','chapter2-shadow','chapter3-nest','chapter3-hatch','chapter5-gate','chapter5-trials','chapter6-arena','chapter6-champion','chapter7-seal','chapter7-mega','chapter6-berry-grove','chapter6-berry-rescue']){const preload=new Image();preload.src='assets/story/'+name+'.webp';}
  draw();
  if(G.Pad&&G.Pad.focusFirst)G.Pad.focusFirst();
 }
 function prologue(done){play('prologue',done);}
 // Keep the legacy public signature for the native onboarding/guide hook.
 function reveal(_dex,done){play('reveal',()=>{syncChapterPurpleRewards();if(done)done();});}
 function chapter3Pending(){return !!(G.DB.save&&G.DB.save.pkmsvvChapter3Pending&&!G.DB.save.pkmsvvChapter3Seen);}
 function markChapter3(){
  const s=G.DB.save;
  if(!s||!s.pkmsvvChapter2Seen||s.pkmsvvChapter3Seen||s.pkmsvvChapter3Pending)return false;
  if(((Number(s.stats&&s.stats.pkmsvvOrbTypeMask)||0)&63)!==63)return false;
  s.pkmsvvChapter3Pending=true;G.DB.commit(true);return true;
 }
 // Purple ticket icon is 'ticket10': one complete x10 Gacha pull per chapter.
 // Persist claim flags alongside this exact player's save, never in a
 // global browser flag. Old completed chapters get one retroactive reward.
 function syncChapterPurpleRewards(){
  const s=G.DB?.save;
  if(!s)return 0;
  const awarded=s.pkmsvvChapterPurpleRewards;
  const flags=(awarded&&typeof awarded==='object'&&!Array.isArray(awarded))?awarded:{};
  // Preserve pre-existing ticket slots: 6=old Mega chapter, 7=Berry. New 8=Ch8 Champion intro, 9=Ch10 Rayquaza.
  const completed=[
   !!(s.pkmsvvStorySeen&&(s.starter||s.partner)),
   !!s.pkmsvvChapter1Seen,!!s.pkmsvvChapter2Seen,!!s.pkmsvvChapter3Seen,
   !!(s.pkmsvvChapter5Seen&&allMultiplayerCompleted(s)),!!s.pkmsvvChapter6Seen,
   chapter9Completed(s),
   !!s.pkmsvvBerryChapterDone,
   !!s.pkmsvvChapter8IntroSeen,
   !!s.pkmsvvChapter10Done
  ];
  let count=0;
  for(let ch=0;ch<completed.length;ch++){
   if(!completed[ch]||flags[ch])continue;
   flags[ch]=true;count++;
  }
  if(!count)return 0;
  s.pkmsvvChapterPurpleRewards=flags;
  s.tickets=s.tickets||{t1:0,t10:0};
  s.tickets.t10=(Number(s.tickets.t10)||0)+count;
  // One commit folds the earned balance into the existing per-save ticket
  // ledger, preventing reload/replay from crediting the same chapter again.
  G.DB.commit(true);
  G.UI?.toast?.(count===1?
   tr('🎟️ Hoàn thành chương · +1 vé tím Gacha ×10!','🎟️ Chapter complete · +1 purple Gacha ×10 ticket!'):
   tr('🎟️ Thưởng các chương đã hoàn thành: +'+count+' vé tím Gacha ×10!','🎟️ Completed chapters reward: +'+count+' purple Gacha ×10 tickets!'),3500);
  return count;
 }
 function chapter3(done){
  play('chapter3',()=>{
   if(G.DB.save){G.DB.save.pkmsvvChapter3Seen=true;G.DB.save.pkmsvvChapter3Pending=false;G.DB.commit(true);syncChapterPurpleRewards();}
   // New players discover multiplayer in sequence, without intercepting its menu.
   if(G.DB.save&&!G.DB.save.pkmsvvChapter5Seen)chapter5(()=>{if(done)done();});
   else if(done)done();
  });
 }
 function chapter2Pending(){return !!(G.DB.save&&G.DB.save.pkmsvvChapter2Pending&&!G.DB.save.pkmsvvChapter2Seen);}
 function chapter1Pending(){return !!(G.DB.save&&G.DB.save.pkmsvvChapter1Pending&&!G.DB.save.pkmsvvChapter1Seen);}
 function markChapter2(){
  const s=G.DB.save;if(!s||s.pkmsvvChapter2Seen||s.pkmsvvChapter2Pending)return;
  s.pkmsvvChapter2Pending=true;G.DB.commit(true);
 }
 function markChapter1(){
  const s=G.DB.save;if(!s||s.pkmsvvChapter1Seen||s.pkmsvvChapter1Pending)return;
  s.pkmsvvChapter1Pending=true;G.DB.commit(true);
 }
 function chapter2(done){
  play('chapter2',()=>{if(G.DB.save){G.DB.save.pkmsvvChapter2Seen=true;G.DB.save.pkmsvvChapter2Pending=false;G.DB.commit(true);syncChapterPurpleRewards();markChapter3();}if(done)done();});
 }
 function chapter1(done){
  play('chapter1',()=>{if(G.DB.save){G.DB.save.pkmsvvChapter1Seen=true;G.DB.save.pkmsvvChapter1Pending=false;G.DB.commit(true);syncChapterPurpleRewards();}if(done)done();});
 }
 // Only Sống Sót and Sống Còn are required for Chapter 6.
 const MP_MODES=Object.freeze(['coop','royale']);
 const MP_OPTIONAL=Object.freeze(['eggrush']);
 const MP_LABELS=Object.freeze({coop:'Sống Sót',royale:'Sống Còn',eggrush:'Tranh Trứng'});
 function multiplayerProgress(save=G.DB?.save){
  const flags=save?.pkmsvvMultiplayerDone||{};
  const done=MP_MODES.filter(mode=>flags[mode]===true);
  return {count:done.length,total:MP_MODES.length,done,missing:MP_MODES.filter(mode=>flags[mode]!==true)};
 }
 function allMultiplayerCompleted(save=G.DB?.save){
  return multiplayerProgress(save).count===MP_MODES.length;
 }
 const CHAMPION_REGIONS=Object.freeze(['Kanto','Johto','Hoenn','Sinnoh','Unova','Kalos','Alola','Galar','Paldea','Votri Valley']);
 function championSealCount(save=G.DB?.save){
  const seals=save?.arenas?.pkmChampion?.seals||{};
  return CHAMPION_REGIONS.filter(region=>seals[region]===true).length;
 }
 function tenChampionCompleted(save=G.DB?.save){return championSealCount(save)===CHAMPION_REGIONS.length;}
 // The completed chapter is the canonical earned entitlement, including old
 // saves. Ten seals, Rayquaza victory, viewing/replaying, and pending flags
 // alone must never unlock postgame. No new save key or retroactive grant.
 function endgameUnlocked(save=G.DB?.save){return save?.pkmsvvChapter10Done===true;}
 // Shared postgame progression policy for the upcoming Raid/Hunter runtime.
 // Species ownership is independent of discovery, battle forms and rank.
 // This is NOT a grant, a launch API or a claim that sprites are ready.
 function legendaryRaidProgress(dex,save=G.DB?.save){
  if(!endgameUnlocked(save))return 'locked-story';
  if(!Number.isSafeInteger(dex)||dex<1||dex>1025||G.DEX_BY?.[dex]?.leg!==true||
   G.PKMSVVBigUpdateQA?.isEggOnly?.(dex))return 'unavailable';
  if(!save?.owned?.[dex]&&!G.PKMSVVLegendaryRaidRewardsQA?.discovered?.(save,dex))return 'normal';
  return save?.shiny?.[dex]?'collected':'hunt';
 }
 function earnedChampion(save=G.DB?.save){
  return Object.values(save?.arenas?.pkmChampion?.seals||{}).some(v=>v===true);
 }
 function oldArenaCup(save=G.DB?.save){
  // Preserve trophies earned before the new Chapter 6 prerequisite existed.
  const a=save?.arenas?.pkmChampion||{};
  return earnedChampion(save)||Object.values(a.trophies||{}).some(v=>v===true);
 }
 function arenaUnlocked(save=G.DB?.save){
  return !!(save?.pkmsvvChapter6Seen&&(allMultiplayerCompleted(save)||oldArenaCup(save)));
 }
 function megaUnlocked(save=G.DB?.save){
  return !!(save?.pkmsvvChapter7Seen&&earnedChampion(save));
 }
 // Called from the *real* multiplayer endRun, never the lobby/room creator.
 function recordMultiplayerCompletion(mode,detail={}){
  const s=G.DB?.save;
  // Record genuinely finished modes even when the player explored Co-op before
  // finishing Chapter 4. Progress is saved now; story/arena gates remain linear.
  if(!s||![...MP_MODES,...MP_OPTIONAL].includes(mode)||detail.abandoned)return false;
  const time=Number(detail.time)||0;
  if(mode==='coop'){
   // A real party wipe is a completed Survival match even before 60 seconds.
   // Voluntary quit/abandon still requires a full minute; no lobby/instant grant.
   if(time<5||(time<60&&detail.completed!==true))return false;
  }else{
   // Competitive modes must have their authoritative final standings.
   const result=detail.result;
   if(!result||!Array.isArray(result.standings)||result.standings.length<2||
    !Number.isFinite(Number(result.finishedAt)))return false;
  }
  s.pkmsvvMultiplayerDone=s.pkmsvvMultiplayerDone||{};
  if(s.pkmsvvMultiplayerDone[mode]===true)return false;
  s.pkmsvvMultiplayerDone[mode]=true;G.DB.commit(true);
  // Chapter 5's one-time reward is earned only when BOTH required modes finish.
  if(allMultiplayerCompleted(s))syncChapterPurpleRewards();
  const progress=multiplayerProgress(s);
  G.UI?.toast?.(MP_OPTIONAL.includes(mode)?
   tr('✅ Tranh Trứng hoàn thành! Đây là chế độ tự chọn.','✅ Egg Rush complete! This mode is optional.'):
   allMultiplayerCompleted(s)?
   (s.pkmsvvChapter5Seen?
    tr('🍓 Đã hoàn thành Sống Sót và Sống Còn! Chương 6 · Bí Mật Berry đã mở.','🍓 Survival and Battle Royale done! Chapter 6 Berry Secrets unlocked.'):
    tr('✅ Đã ghi nhận đủ 2/2 chế độ! Hãy tiếp tục cốt truyện đến Chương 5 rồi hoàn thành Chương 6 để mở Arena.','✅ Both modes recorded (2/2)! Continue to Chapter 5, then complete Chapter 6 to unlock Arena.')):
   tr('✅ Hoàn thành '+MP_LABELS[mode]+' · '+progress.count+'/2 chế độ bắt buộc.','✅ Completed '+MP_LABELS[mode]+' · '+progress.count+'/2 required modes.'),3500);
  return true;
 }
 function chapter5(done){
  if(!G.DB?.save?.pkmsvvChapter3Seen){done?.(false);return false;}
  const first=!G.DB.save.pkmsvvChapter5Seen;
  play('chapter5',()=>{G.DB.save.pkmsvvChapter5Seen=true;G.DB.commit(true);
   syncChapterPurpleRewards();
   if(first)G.UI?.toast?.(tr('Pippi · Có thể học Gọi Em Họ khi Thân thiết đạt 4!','Pippi · Call Cousin training is available at Bond 4!'),4000);
   done?.(true);});return true;
 }
 function chapter6(done){
  // Internal chapter6 = visible Chapter 7 Arena. First complete Chapter 6 Berry.
  if(!G.DB?.save?.pkmsvvChapter5Seen||!allMultiplayerCompleted()||!G.DB.save.pkmsvvBerryChapterDone){done?.(false);return false;}
  play('chapter6',()=>{G.DB.save.pkmsvvChapter6Seen=true;G.DB.commit(true);
   syncChapterPurpleRewards();done?.(true);});return true;
 }
 function chapter8(done){
  const save=G.DB?.save;
  if(!save?.pkmsvvChapter6Seen){done?.(false);return false;}
  play('championTen',()=>{
   save.pkmsvvChapter8IntroSeen=true;save.pkmsvvChapter8Pending=false;
   G.DB.commit(true);syncChapterPurpleRewards();done?.(true);
  });return true;
 }
 // Legacy pkmsvvChapter7Seen was the Mega-access gate on older saves.
 // Keep it permanently true after the FIRST Champion and never revoke old access.
 function onChampionSeal(){
  const save=G.DB?.save;if(!save)return false;
  if(earnedChampion(save)&&!save.pkmsvvChapter7Seen){
   save.pkmsvvChapter7Seen=true;G.UI?.toast?.(tr('✧ Đã mở Máy quay Sức mạnh Đặc biệt!','✧ Special Power machine unlocked!'),3500);
  }
  if(tenChampionCompleted(save)&&!save.pkmsvvChapter10Done)
   save.pkmsvvChapter10Pending=true;
  G.DB.commit(true);return tenChampionCompleted(save);
 }
 function firstMegaUnlocked(save=G.DB?.save){
  if(!save?.pkmsvvChapter7Seen)return false;
  const forms=G.PKMSVV_MEGA_CATALOG||[];
  const phase=G.PKMSVVMegaPhase3;
  return forms.some(f=>f?.artReady===true&&(
   typeof phase?.isBattleReady==='function'?phase.isBattleReady(f):
   phase?.isUnlocked?.(f)
  ));
 }
 // Keep the existing save fields and reward slot 6 forever. Older
 // completed Mega chapters are grandfathered even if the form is no longer
 // supported or the player no longer equips it.
 function chapter9Completed(s=G.DB?.save){
  return !!(s&&(s.pkmsvvChapter9MegaDone===true||s.pkmsvvChapter9MegaSeen===true||
   (s.pkmsvvChapter7Seen===true&&s.pkmsvvChapterPurpleRewards?.[6]===true)));
 }
 // Legacy purchase/unlock notifications cannot complete the new use milestone.
 function onMegaUnlocked(){return false;}
 function onSpecialPowerUsed(p,id,form=null){
  const s=G.DB?.save;
  if(!s||G.DB?.guest||!s.pkmsvvChapter6Seen||!s.pkmsvvChapter7Seen||
     chapter9Completed(s)||!p||p!==G.Game?.player||G.Game?.state!=='playing'||
     p.dead||p.lanBot||p.remote||p.regionalIdentity)return false;
  const dex=Number(p.dex),owned=!!(s.owned?.[dex]||s.shiny?.[dex]||Number(s.partner)===dex);
  if(!Number.isInteger(dex)||dex<1||dex>1025||!owned)return false;
  if(id==='mega'){
   const api=G.PKMSVVMegaPhase3;
   if(!form||form.dex!==dex||p._megaActive!==true||p._megaFormSprite!==form.spriteId||
      api?.publicCombatSupported?.(form,!!p.shiny)!==true||api.isUnlocked?.(form)!==true)return false;
  }else{
   const api=G.PKMSVVSpecialPowerQA,r=api?.state?.(p);
   if(!['dynamax','gigantamax','zmove','terastal'].includes(id)||
      p._pkmsvvSpecialPowerActive!==id||r?.id!==id||!(r.remaining>0)||api?.unlocked?.(s,id,dex)!==true)return false;
   if(id==='gigantamax'&&(!api.gmaxArt?.(dex,!!p.shiny)||r.baseDex!==dex))return false;
   if(['zmove','terastal'].includes(id)&&!api.availableTypes?.(s,id,dex)?.includes(r.powerType))return false;
  }
  // Keep the receipt and the old reward idempotence; a failed first save
  // must not permanently mark this chapter completed.
  const oldDone=s.pkmsvvChapter9MegaDone,oldPending=s.pkmsvvChapter9Pending;
  s.pkmsvvChapter9MegaDone=true;s.pkmsvvChapter9Pending=true;
  try{
   if(G.DB.commit(true)===false)throw Error('Chapter 9 save failed');
  }catch(_){
   if(oldDone===undefined)delete s.pkmsvvChapter9MegaDone;else s.pkmsvvChapter9MegaDone=oldDone;
   if(oldPending===undefined)delete s.pkmsvvChapter9Pending;else s.pkmsvvChapter9Pending=oldPending;
   return false;
  }
  syncChapterPurpleRewards();
  G.UI?.toast?.(tr('✧ Sức mạnh đặc biệt đã được sử dụng! Hoàn thành Chương 9 · Xem truyện trong Ký Ức.',
   '✧ Special power activated! Chapter 9 complete · View story in Memories.'),4000);
  return true;
 }
 function chapter7(done){
  const save=G.DB?.save;
  if(!chapter9Completed(save)){done?.(false);return false;}
  play('chapter7',()=>{
   save.pkmsvvChapter9MegaDone=true;save.pkmsvvChapter9MegaSeen=true;save.pkmsvvChapter9Pending=false;
   G.DB.commit(true);syncChapterPurpleRewards();done?.(true);
  });return true;
 }
 function chapter10(done){
  const save=G.DB?.save;
  if(!tenChampionCompleted(save)||!save?.pkmsvvRayquazaDefeated){done?.(false);return false;}
  play('chapter10',()=>{
   save.pkmsvvChapter10Seen=true;save.pkmsvvChapter10Done=true;save.pkmsvvChapter10Pending=false;
   // Retain any historical Shadow flag in old saves, but no new story hook.
   // Optional new content is postgame, not an unfinished Chapter 11.
   G.DB.commit(true);syncChapterPurpleRewards();done?.(true);
  });return true;
 }
 function berryChapter(done){
  if(!G.DB?.save?.pkmsvvChapter5Seen||(!allMultiplayerCompleted()&&!G.DB.save.pkmsvvBerryIntroSeen&&!G.DB.save.pkmsvvChapter6Seen)){done?.(false);return false;}
  const already=!!G.DB.save.pkmsvvBerryIntroSeen;
  play('berry',()=>{
   if(!already&&G.DB?.save){
    G.DB.save.pkmsvvBerryIntroSeen=true;
    // Two free starter berries: keeps onboarding possible without purchases.
    G.PKMSVVBerry?.grant?.('oran',1);
    G.PKMSVVBerry?.grant?.('liechi',1);
    G.DB.commit(true);
   }
   done?.(true);
  },already);
  return true;
 }
 function replay(type='prologue'){play(['chapter1','chapter2','chapter3','chapter5','berry','chapter6','championTen','chapter7','chapter10'].includes(type)?type:'prologue',()=>G.Flow.goMenu(),true);}
 let memoryReplayActive=false;
 // Read-only unlock guide: a locked chapter is always visible in Memories
 // so players know exactly what to do next. Uses the same save gates as play().
 function chapterUnlockHints(save=G.DB?.save){
  const p=multiplayerProgress(save);
  const berryUsed=G.PKMSVVBerry?.chapterProgress?.()??
   Object.values(save?.pkmsvvBerry?.used||{}).filter(Boolean).length;
  const orbMask=Number(save?.stats?.pkmsvvOrbTypeMask)||0;
  const orbs=Array.from({length:6},(_,i)=>(orbMask>>i)&1).reduce((a,b)=>a+b,0);
  const seals=championSealCount(save);
  const survival=save?.pkmsvvMultiplayerDone?.coop===true;
  const royale=save?.pkmsvvMultiplayerDone?.royale===true;
  const marker=done=>done?'✅':'⬜';
  return {
   prologue:tr('Bắt đầu hành trình','Begin the journey'),
   chapter1:tr('Hoàn thành trận đầu tiên và trở về','Finish your first run and return'),
   chapter2:tr('Học đủ 8 kỹ năng trong một trận','Learn all 8 skills in one run'),
   chapter3:tr('Sử dụng đủ 6 loại Mystery Orb: ','Use all six Mystery Orb types: ')+orbs+'/6',
   chapter5:tr('Hoàn thành cốt truyện Chương 4','Finish Chapter 4 story'),
   berry:tr('Chương 5 · Sống Sót ','Chapter 5 · Survival ')+marker(survival)+
    tr(' · Sống Còn ',' · Royale ')+marker(royale)+' · '+p.count+'/2',
   chapter6:tr('Chương 6 · Dùng 5 loại Berry khác nhau: ','Chapter 6 · Use five different Berries: ')+berryUsed+'/5',
   championTen:tr('Mở Arena bằng cách hoàn thành Chương 7','Open Arena by completing Chapter 7'),
   chapter7:tr('Hạ Champion đầu tiên, mở khóa và kích hoạt một sức mạnh đặc biệt trên Pokémon phù hợp trong trận',
    'Defeat your first Champion, unlock and activate any compatible special power in battle'),
   chapter10:tr('Thu thập 10 Ấn Chứng Vương Miện: ','Collect ten Crown Seals: ')+seals+
    '/10'+tr(' · đánh bại Rayquaza',' · defeat Rayquaza')
  };
 }
 function memories(){
  const s=G.DB.save||{};
  // The default Memories menu opens the next available chapter to replay.
  // Cycling through chapters never modifies progress.
  const available=['prologue'];
  if(s.pkmsvvChapter1Seen)available.push('chapter1');
  if(s.pkmsvvChapter2Seen)available.push('chapter2');
  if(s.pkmsvvChapter3Seen)available.push('chapter3');
  // Story continuation is selectable before first completion, without blocking LAN.
  if(s.pkmsvvChapter3Seen)available.push('chapter5');
  if(s.pkmsvvChapter5Seen&&(allMultiplayerCompleted(s)||s.pkmsvvBerryIntroSeen||s.pkmsvvChapter6Seen))available.push('berry');
  if((s.pkmsvvChapter5Seen&&allMultiplayerCompleted(s)&&s.pkmsvvBerryChapterDone)||s.pkmsvvChapter6Seen)available.push('chapter6');
  if(arenaUnlocked(s))available.push('championTen');
  if(chapter9Completed(s))available.push('chapter7');
  if(endgameUnlocked(s)||(s.pkmsvvRayquazaDefeated&&tenChampionCompleted(s)))available.push('chapter10');
  // Show all ten story chapters and their gates, including a brand-new save.
  // A quick Back/Next or an Android back event must not stack two selectors.
  if(document.querySelector('.pkmsvv-memory-chooser'))return;
  const choices=document.createElement('section');
  choices.className='pkmsvv-memory-chooser';choices.setAttribute('role','dialog');
  choices.setAttribute('aria-label',tr('Ký Ức','Memories'));
  const labels={prologue:tr('Chương 1 · Thức Tỉnh','Chapter 1 · Awakening'),
   chapter1:tr('Chương 2 · Những Mảnh Ký Ức','Chapter 2 · Memory Fragments'),
   chapter2:tr('Chương 3 · Tiếng Vọng Thứ Tám','Chapter 3 · The Eighth Echo'),
   chapter3:tr('Chương 4 · Mầm Sống Bị Lãng Quên','Chapter 4 · Forgotten Life'),
   chapter5:tr('Chương 5 · Đồng Hành','Chapter 5 · Companions'),
   berry:tr('Chương 6 · Bí Mật Berry','Chapter 6 · Berry Secrets'),
   chapter6:tr('Chương 7 · Đấu Trường Vương Miện','Chapter 7 · Crown Arena'),
   championTen:tr('Chương 8 · Bí Mật Champion','Chapter 8 · The Champions'),
   chapter7:tr('Chương 9 · Sức Mạnh Đặc Biệt','Chapter 9 · Special Power Awakening'),
   chapter10:tr('Chương 10 · Hồi Kết Chuyển Sinh','Chapter 10 · Rebirth Finale')};
  // Android landscape can be shorter than the list of ten chapters.
  // Keep Exit visible and scroll ONLY the chapter grid, not the game behind it.
  choices.setAttribute('aria-modal','true');
  const hints=chapterUnlockHints(s);
  const guide=Object.keys(labels).map(c=>{
   const unlocked=available.includes(c);
   const hint=hints[c]||'';
   return '<button type="button" class="btn pkmsvv-memory-chapter '+(unlocked?'gold is-open':'is-locked')+
    '" data-chapter="'+c+'" '+(unlocked?'':'disabled aria-disabled="true"')+
    '><span class="pkmsvv-memory-name">'+labels[c]+'</span>'+
    '<small class="pkmsvv-memory-requirement">'+(unlocked?'✅ ':'🔒 ')+hint+'</small></button>';
  }).join('');
  choices.innerHTML='<div class="pkmsvv-memory-inner">'+
   '<div class="pkmsvv-memory-head"><h2>'+tr('Ký Ức','Memories')+'</h2>'+
   '<button type="button" class="btn ghost pkmsvv-memory-close" data-close="1" aria-label="'+tr('Đóng Ký Ức','Close Memories')+'">✕</button></div>'+
   '<p class="pkmsvv-memory-summary">'+tr('Đã mở ','Unlocked ')+available.length+
     '/10 · '+tr('Chương khóa có ghi rõ điều kiện bên dưới','Locked chapters show the steps to unlock them')+'</p>'+
   '<div class="pkmsvv-memory-scroll" role="group" aria-label="'+tr('Chọn chương','Select chapter')+'">'+
   guide+
   '</div><button type="button" class="btn ghost pkmsvv-memory-footer" data-close="1">'+tr('Đóng · Trở về','Close · Back')+'</button></div>';
  document.body.appendChild(choices);
  const closeChooser=(restoreMenu=true)=>{
   document.removeEventListener('keydown',onKey,true);
   document.removeEventListener('backbutton',onBack,true);
   choices.remove();
   if(restoreMenu){
    memoryReplayActive=false;
    // A story replay may have hidden scr-menu and topbar. Restore them only
    // when the chooser actually closes, never when a chapter is selected.
    // Always rebuild the actual menu after a replay: a visible scr-menu flag
    // can survive while its child panels/chrome are hidden in Android WebView.
    G.Flow.goMenu();
   }
  };
  const onKey=e=>{
   if(e.key==='Escape'||e.key==='Backspace'){
    e.preventDefault();e.stopPropagation();closeChooser();
   }
  };
  const onBack=e=>{e.preventDefault?.();closeChooser();};
  document.addEventListener('keydown',onKey,true);
  document.addEventListener('backbutton',onBack,true);
  choices.addEventListener('click',e=>{if(e.target===choices)closeChooser();});
  // The game canvas disables native touch scrolling on some Android WebViews.
  // Explicitly scroll this one modal with a single finger; do not zoom/pan the game.
  const scroll=choices.querySelector('.pkmsvv-memory-scroll');
  G.V4Tower?.memories?.(scroll,closeChooser);
  let lastTouchY=0;
  scroll.addEventListener('touchstart',e=>{
   if(e.touches.length===1)lastTouchY=e.touches[0].clientY;
  },{passive:true});
  scroll.addEventListener('touchmove',e=>{
   if(e.touches.length!==1){if(e.cancelable)e.preventDefault();return;}
   const y=e.touches[0].clientY;
   if(scroll.scrollHeight>scroll.clientHeight)scroll.scrollTop+=lastTouchY-y;
   lastTouchY=y;
   if(e.cancelable)e.preventDefault();
  },{passive:false});
  choices.querySelectorAll('[data-chapter]').forEach(el=>{el.onclick=()=>{
   const chapter=el.dataset.chapter;closeChooser(false);memoryReplayActive=true;
   if(chapter==='berry'&&!G.DB?.save?.pkmsvvBerryIntroSeen)berryChapter(()=>G.Flow.goMenu());
   else if(chapter==='chapter5'&&!G.DB?.save?.pkmsvvChapter5Seen)chapter5(()=>G.Flow.goMenu());
   else if(chapter==='chapter6'&&!G.DB?.save?.pkmsvvChapter6Seen)chapter6(()=>G.Flow.goMenu());
   else if(chapter==='championTen'&&!G.DB?.save?.pkmsvvChapter8IntroSeen)chapter8(()=>G.Flow.goMenu());
   else if(chapter==='chapter7'&&!G.DB?.save?.pkmsvvChapter9MegaSeen)chapter7(()=>G.Flow.goMenu());
   else if(chapter==='chapter10'&&!endgameUnlocked()){
    if(!chapter10(()=>G.Flow.goMenu())){memoryReplayActive=false;G.Flow.goMenu();memories();}
   }
   else replay(chapter);
  };});
  choices.querySelectorAll('[data-close]').forEach(el=>{el.onclick=()=>closeChooser();});
  choices.querySelector('.pkmsvv-memory-close')?.focus?.({preventScroll:true});
 }
 function init(){
  $('pkmsvv-story-next').onclick=advance;
  $('pkmsvv-story-skip').onclick=skipStory;
  $('pkmsvv-story-name-form').onsubmit=saveName;
  $('pkmsvv-story-frame').onclick=e=>{if(!e.target.closest('button'))advance();};
  window.addEventListener('keydown',e=>{
   if(!mode)return;
   if(e.target&&e.target.closest&&e.target.closest('input,textarea,select,button'))return;
   if(['Enter',' ','ArrowRight'].includes(e.key)){e.preventDefault();e.stopPropagation();advance();}
   else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();skipStory();}
  },true);
 }
 return {init,canonicalStarterPatch,migrateStarter,prologue,reveal,replay,memories,chapterUnlockHints,syncChapterPurpleRewards,chapter1,chapter2,chapter3,chapter5,berryChapter,chapter6,chapter7,chapter8,chapter10,onChampionSeal,onMegaUnlocked,onSpecialPowerUsed,chapter9Completed,firstMegaUnlocked,championSealCount,tenChampionCompleted,endgameUnlocked,legendaryRaidProgress,multiplayerProgress,allMultiplayerCompleted,recordMultiplayerCompletion,arenaUnlocked,earnedChampion,megaUnlocked,markChapter1,markChapter2,markChapter3,chapter1Pending,chapter2Pending,chapter3Pending};
})();
