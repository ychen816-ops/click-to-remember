# CLICK to Remember!

**A one-click memory service for people leaving New York.**
**一个为即将离开纽约的人准备的"一键记忆服务"。**

---

## English

**LEAVING NEW YORK? We'll take care of your memories!**

*CLICK to Remember!* is a cheerful, slightly cheap website that promises to look after your New York memories before you go. It borrows the language of convenience from Silicon Valley (one click, more, forever, made for sharing) and applies it to something that cannot be optimized. Every button does exactly what it says. Every result moves the memory further from what really happened.

The project starts from an idea at the center of my MFA thesis: memory is not a stored copy. Each time we recall something, it changes. The mind fills gaps with invented details. Over time a memory wears down to a single image or word. Our personal pictures of a place slowly merge into the shared, generic picture everyone has of it. Here, that distortion is the design material. The AI does not solve a problem. It performs one.

### How it works

The visitor writes one memory by filling in five blanks: when it was, where they were (by its real name), who was there, one small thing only they noticed, and how their body felt. The site joins the blanks into a short paragraph. Then three buttons go to work on it, each in its own column, one small change per click.

- **CLICK to remember more!** *(adding)* A small language model running on my own computer invents one sensory detail per click: a sound, then a smell, a touch, a sight, a temperature. Each one is written in the visitor's voice and fits the place they described. The new sentence appears highlighted, then fades until it looks exactly like their own words. After a few clicks, they can no longer tell which details were really theirs.
- **CLICK to remember forever!** *(subtracting)* Rule-based grammar tagging removes about half of the words on each click: first the words that belong to the form, then the least important parts of speech. The visitor's own names and things are kept longest. The memory erodes until two words are left, for example *ruby's Milly*.
- **CLICK to make it relatable!** *(replacing)* The language model finds the most personal detail. A generative grammar replaces it with a New York cliché of the same kind. *ruby's cafe* becomes *the kind of cafe you see in every movie*. *Milly* becomes *a good friend*. The original stays on the page, struck through, so the memory is covered layer by layer until it belongs to everyone. *"Relatable"* is social media's word for "everyone can see themselves in it." Here it means erasing what made the memory yours.

At checkout, a little printer prints a **service record**, with sound. It carries 3D souvenirs chosen from the visitor's own words, a rubber stamp with their place and time, the final version from each button, and the number of clicks. The visitor tears it off and keeps it. At the top of the record, above every machine-made version, sits the rough original that only they could have written.

**Nothing is stored.** There is no login, no database and no server. Close the page and the memory is gone.

### The gift

The project takes the form of **a gift**. I give it to friends who are leaving New York, as a card with a link, or by sitting with them while they use it. They keep the printed record. Following Marcel Mauss, the giving is part of the work: a gift sustains a relationship that a service never could.

### Why

If a language model can write a convincing love letter, what makes the letter meaningful to the person who receives it? In this project the machine can make a memory longer, shorter or more beautiful. What means anything is the specific, imperfect original, and the person who notices what was lost.

### Technology

Plain HTML, CSS and JavaScript. **Qwen2.5-1.5B-Instruct** runs locally in Llama App, so the visitor's words never leave the computer. **RiTa** handles part-of-speech tagging and the generative grammar. **Three.js** and Web Audio drive the printer. The souvenir icons are Microsoft Fluent Emoji 3D, chosen by matching words. No images are generated.

*Graduate Studio: Technology B · MFA Communication Design, Pratt Institute · Project 3: Alternative Now(s)*

---

## 中文

**要离开纽约了吗？你的记忆，交给我们！**

《CLICK to Remember!》是一个热情过头、带点廉价感的网站，承诺在你离开纽约之前，替你照顾好在这里的记忆。它借用了硅谷式的便利话术，比如"一键"、"更多"、"永远"、"为分享而优化"，把这些话用在一件无法被优化的事情上。每个按钮都说到做到，而每一次的结果，都让记忆离真实发生过的事更远一点。

这个项目来自我 MFA 毕业论文的核心想法：记忆不是一份存好的副本。每回想一次，它就改变一次。大脑会自己编造细节来填补空白。时间久了，一段记忆会磨损到只剩一个画面或一个词。我们对一个地方的私人印象，也会慢慢融进所有人共有的那张"标准照片"。在这里，这种失真就是设计的材料。AI 没有解决任何问题，它只是把这个问题演了出来。

### 怎么运作

访客先用填空的方式写下一段记忆，一共五个空：那是什么时候，你在哪里（写真实的名字），谁在场，一个只有你注意到的小东西，还有当时身体的感觉。网站把这些空连成一小段文字，然后三个按钮分别在三栏里处理它，每点一下只改一个小地方。

- **CLICK to remember more!（添加）** 一个在我自己电脑上运行的小型语言模型，每点一次就编造一个感官细节，依次是声音、气味、触感、画面、温度。每一句都模仿访客自己的语气，也符合他们描述的地点。新句子出现时带着黄色高亮，几秒后慢慢褪色，直到和访客自己写的字一模一样。点几次之后，访客就分不清哪些细节是真的了。
- **CLICK to remember forever!（删减）** 用基于规则的词性标注，每点一次删掉大约一半的词：先删表格自带的套话，再按词性删掉最不重要的部分。访客自己写下的名字和事物会留到最后。记忆一路磨损，最后只剩两个词，比如 *ruby's Milly*。
- **CLICK to make it relatable!（替换）** 语言模型找出最私人的那个细节，生成式语法再把它换成同一类的纽约套话。*ruby's cafe* 变成"电影里常见的那种咖啡馆"，*Milly* 变成"一个好朋友"。原文不会消失，而是被划掉留在页面上，记忆一层一层被覆盖，直到它属于所有人。"Relatable"是社交媒体上的说法，意思是"每个人都能在里面看到自己"；在这里，它意味着抹掉让这段记忆属于你的那些东西。

结账时，一台小打印机会带着打印声，慢慢打出一张**服务小票**。小票上有根据访客自己的文字挑出的 3D 小物件、一枚盖着他们的地点和时间的印章、每个按钮处理后的最终版本，以及点击次数。访客把它撕下来带走。小票的最上方，在所有机器生成的版本之上，是那段粗糙的原文，只有他们自己写得出来。

**什么都不会被保存。** 没有登录，没有数据库，没有服务器。关掉页面，记忆就消失了。

### 礼物

这个项目的形式是**一份礼物**。我把它送给即将离开纽约的朋友：可能是一张写着链接的卡片，也可能是陪在他们身边一起用。他们留下的，是那张打印出来的小票。借用 Marcel Mauss 的观点，送出的过程本身就是作品的一部分：礼物维系的是一段关系，这是任何服务都做不到的。

### 为什么

如果语言模型能写出一封足以乱真的情书，那么对收信的人来说，这封信的意义从哪里来？在这个项目里，机器可以把记忆变长、变短、变得更美。但真正有意义的，是那段具体又不完美的原文，以及注意到失去了什么的那个人。

### 技术

纯 HTML、CSS 和 JavaScript。**Qwen2.5-1.5B-Instruct** 通过 Llama App 在本地运行，访客写下的文字不会离开这台电脑。**RiTa** 负责词性标注和生成式语法。**Three.js** 和 Web Audio 负责打印机的画面和声音。小票上的图标来自微软的 Fluent Emoji 3D，根据文字匹配挑选，没有生成任何图片。

*Graduate Studio: Technology B · 普瑞特艺术学院 MFA 传达设计 · Project 3: Alternative Now(s)*
