CREATE TABLE IF NOT EXISTS anime_catalog (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  genre TEXT NOT NULL,
  genres_json TEXT NOT NULL,
  emoji TEXT NOT NULL,
  tone TEXT NOT NULL,
  anilist_name TEXT NOT NULL,
  sort_order INTEGER NOT NULL UNIQUE
);

INSERT OR IGNORE INTO anime_catalog (id,name,genre,genres_json,emoji,tone,anilist_name,sort_order) VALUES
('frieren','Провожающая в последний путь Фрирен','Фэнтези · приключения','["fantasy","adventure","drama"]','✨','mint','Frieren: Beyond Journey’s End',1),
('fullmetal','Стальной алхимик: Братство','Приключения · драма','["fantasy","adventure","drama"]','⚙️','gold','Fullmetal Alchemist: Brotherhood',2),
('steins-gate','Врата Штейна','Фантастика · триллер','["science-fiction","thriller"]','⏳','lilac','Steins;Gate',3),
('violet-evergarden','Вайолет Эвергарден','Драма · повседневность','["drama","slice-of-life"]','✉️','rose','Violet Evergarden',4),
('aot','Атака титанов','Экшен · фэнтези','["action","fantasy","mystery"]','🪽','stone','Attack on Titan',5),
('death-note','Тетрадь смерти','Триллер · мистика','["thriller","psychological"]','📓','dark','Death Note',6),
('demon-slayer','Истребитель демонов','Экшен · фэнтези','["action","fantasy","drama"]','🌊','red','Demon Slayer: Kimetsu no Yaiba',7),
('spy-family','Семья шпиона','Комедия · приключения','["comedy","adventure","family"]','🕵️','mint','SPY x FAMILY',8),
('jujutsu-kaisen','Магическая битва','Экшен · сверхъестественное','["action","supernatural","fantasy"]','👊','lilac','Jujutsu Kaisen',9),
('one-piece','Ван-Пис','Приключения · комедия','["adventure","comedy","friendship"]','☠️','blue','One Piece',10),
('naruto','Наруто','Приключения · экшен','["adventure","action","fantasy","friendship"]','🍥','orange','Naruto',11),
('sailor-moon','Сейлор Мун','Махо-сёдзё · романтика','["magical-girl","romance","friendship"]','🌙','rose','Sailor Moon',12),
('cowboy-bebop','Ковбой Бибоп','Фантастика · нуар','["science-fiction","noir","drama"]','🚀','blue','Cowboy Bebop',13),
('spirited-away','Унесённые призраками','Фэнтези · приключения','["fantasy","adventure","coming-of-age"]','🏮','gold','Spirited Away',14),
('howls-moving-castle','Ходячий замок','Фэнтези · романтика','["fantasy","romance","drama"]','🏰','mint','Howl’s Moving Castle',15),
('your-name','Твоё имя','Романтика · фантастика','["romance","science-fiction","drama"]','☄️','lilac','Your Name',16),
('haikyuu','Волейбол!!','Спорт · комедия','["sports","comedy","friendship"]','🏐','orange','Haikyu!!',17),
('mob-psycho','Моб Психо 100','Комедия · экшен','["comedy","action","supernatural","drama"]','💥','red','Mob Psycho 100',18),
('evangelion','Евангелион','Меха · психологическая драма','["mecha","psychological","science-fiction","drama"]','🤖','stone','Neon Genesis Evangelion',19),
('hunter-x-hunter','Охотник × Охотник','Приключения · фэнтези','["adventure","fantasy","friendship"]','🎣','blue','Hunter x Hunter',20);
