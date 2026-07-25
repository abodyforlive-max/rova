const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  EmbedBuilder,
  PermissionFlagsBits,
} = require("discord.js");
const fs = require("fs");
const path = require("path");

// ─── إعدادات ───────────────────────────────────────────────────────────────
const TOKEN = process.env.TOKEN;         // توكن البوت
const CLIENT_ID = process.env.CLIENT_ID; // ID البوت

if (!TOKEN || !CLIENT_ID) {
  console.error("❌ تأكد من إضافة TOKEN و CLIENT_ID في متغيرات البيئة.");
  process.exit(1);
}

// ─── حفظ إعدادات القنوات ───────────────────────────────────────────────────
const configPath = path.join(__dirname, "config.json");
let config = {};
try {
  config = JSON.parse(fs.readFileSync(configPath, "utf-8"));
} catch {
  config = {};
}
function saveConfig() {
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
}

// ─── تعريف الأوامر ──────────────────────────────────────────────────────────
const commands = [
  new SlashCommandBuilder()
    .setName("تقييم")
    .setDescription("⭐ أرسل تقييمك لتجربتك معنا الآن"),

  new SlashCommandBuilder()
    .setName("تحديد_روم")
    .setDescription("📌 تحديد قناة إرسال التقييمات")
    .addChannelOption((opt) =>
      opt.setName("القناة").setDescription("اختر القناة").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
].map((cmd) => cmd.toJSON());

// ─── البوت ─────────────────────────────────────────────────────────────────
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once("ready", async () => {
  const rest = new REST({ version: "10" }).setToken(TOKEN);
  try {
    await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
    console.log(`✅ البوت جاهز: ${client.user.tag}`);
  } catch (err) {
    console.error("❌ خطأ في تسجيل الأوامر:", err);
  }
});

// ─── التفاعلات ─────────────────────────────────────────────────────────────
client.on("interactionCreate", async (interaction) => {
  try {
    // ── أمر /تقييم ──
    if (
      interaction.isChatInputCommand() &&
      interaction.commandName === "تقييم"
    ) {
      const select = new StringSelectMenuBuilder()
        .setCustomId("rating_stars")
        .setPlaceholder("✨ اختر تقييمك بالنجوم")
        .addOptions([
          { label: "⭐⭐⭐⭐⭐  ممتاز جداً", value: "5", emoji: "🌟" },
          { label: "⭐⭐⭐⭐    جيد جداً",   value: "4", emoji: "✨" },
          { label: "⭐⭐⭐      جيد",          value: "3", emoji: "⭐" },
          { label: "⭐⭐        مقبول",        value: "2", emoji: "💫" },
          { label: "⭐          ضعيف",          value: "1", emoji: "😔" },
        ]);

      const row = new ActionRowBuilder().addComponents(select);

      const embed = new EmbedBuilder()
        .setTitle("🌟 نظام التقييمات")
        .setDescription(
          "```\nنسعد بسماع رأيك!\nاختر عدد النجوم التي تعكس تجربتك معنا\n```"
        )
        .addFields({ name: "⭐⭐⭐⭐⭐", value: "ممتاز جداً", inline: true })
        .addFields({ name: "⭐⭐⭐⭐", value: "جيد جداً", inline: true })
        .addFields({ name: "⭐⭐⭐", value: "جيد", inline: true })
        .setColor(0xffd700)
        .setFooter({ text: "💛 رأيك يهمنا ويساعدنا على التطور" })
        .setTimestamp();

      await interaction.reply({
        embeds: [embed],
        components: [row],
        ephemeral: true,
      });
    }

    // ── اختيار النجوم (select menu) ──
    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === "rating_stars"
    ) {
      const stars = interaction.values[0];
      const starsEmoji = "⭐".repeat(parseInt(stars));

      const modal = new ModalBuilder()
        .setCustomId(`rating_modal_${stars}`)
        .setTitle(`${starsEmoji} إرسال تقييمك`);

      const nameInput = new TextInputBuilder()
        .setCustomId("name")
        .setLabel("👤 اسمك")
        .setPlaceholder("أدخل اسمك هنا...")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(50);

      const orderInput = new TextInputBuilder()
        .setCustomId("order")
        .setLabel("📦 طلبك")
        .setPlaceholder("ما هو الطلب أو الخدمة التي استفدت منها؟")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100);

      const reasonInput = new TextInputBuilder()
        .setCustomId("reason")
        .setLabel("💬 سبب التقييم")
        .setPlaceholder("شاركنا تجربتك بالتفصيل...")
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(500);

      modal.addComponents(
        new ActionRowBuilder().addComponents(nameInput),
        new ActionRowBuilder().addComponents(orderInput),
        new ActionRowBuilder().addComponents(reasonInput)
      );

      await interaction.showModal(modal);
    }

    // ── إرسال النموذج (modal submit) ──
    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("rating_modal_")
    ) {
      const stars = parseInt(interaction.customId.replace("rating_modal_", ""));
      const name = interaction.fields.getTextInputValue("name");
      const order = interaction.fields.getTextInputValue("order");
      const reason = interaction.fields.getTextInputValue("reason");

      const filledStars = "⭐".repeat(stars);
      const emptyStars = "☆".repeat(5 - stars);
      const starsBar = filledStars + emptyStars;

      const colorMap = {
        5: 0xffd700,
        4: 0x00e676,
        3: 0x29b6f6,
        2: 0xff9800,
        1: 0xef5350,
      };
      const labelMap = {
        5: "ممتاز جداً 🌟",
        4: "جيد جداً ✨",
        3: "جيد ⭐",
        2: "مقبول 💫",
        1: "ضعيف 😔",
      };
      const badgeMap = {
        5: "🏆",
        4: "🥇",
        3: "🥈",
        2: "🥉",
        1: "📉",
      };

      const ratingEmbed = new EmbedBuilder()
        .setTitle(`${badgeMap[stars]} تقييم جديد`)
        .setColor(colorMap[stars])
        .setDescription(
          `> **${starsBar}**\n> **${labelMap[stars]}** — ${stars} من 5 نجوم`
        )
        .addFields(
          { name: "👤 الاسم",         value: `\`${name}\``,   inline: true },
          { name: "📦 الطلب",         value: `\`${order}\``,  inline: true },
          { name: "\u200B",            value: "\u200B",          inline: true },
          { name: "💬 سبب التقييم",   value: reason,             inline: false }
        )
        .setFooter({
          text: `المُقيِّم: ${interaction.user.tag}`,
          iconURL: interaction.user.displayAvatarURL({ dynamic: true }),
        })
        .setTimestamp();

      const guildId = interaction.guildId;
      const channelId = config[guildId];

      if (!channelId) {
        await interaction.reply({
          content:
            "⚠️ لم يتم تحديد قناة التقييمات بعد.\nاستخدم `/تحديد_روم` لتعيين القناة.",
          ephemeral: true,
        });
        return;
      }

      const channel = client.channels.cache.get(channelId);
      if (!channel) {
        await interaction.reply({
          content: "❌ القناة المحددة غير موجودة أو البوت لا يملك الصلاحية.",
          ephemeral: true,
        });
        return;
      }

      await channel.send({ embeds: [ratingEmbed] });

      const successEmbed = new EmbedBuilder()
        .setTitle("✅ تم إرسال تقييمك بنجاح!")
        .setDescription(`شكراً لك **${name}** على تقييمك الثمين 💛\nرأيك يساعدنا على التحسين المستمر.`)
        .setColor(0x00e676)
        .setFooter({ text: "نتطلع دائماً إلى خدمتك بأفضل صورة ✨" });

      await interaction.reply({ embeds: [successEmbed], ephemeral: true });
    }

    // ── أمر /تحديد_روم ──
    if (
      interaction.isChatInputCommand() &&
      interaction.commandName === "تحديد_روم"
    ) {
      const channel = interaction.options.getChannel("القناة");
      config[interaction.guildId] = channel.id;
      saveConfig();

      const embed = new EmbedBuilder()
        .setTitle("✅ تم تحديد قناة التقييمات")
        .setDescription(`سيتم إرسال جميع التقييمات إلى ${channel} من الآن فصاعداً.`)
        .setColor(0x00e676)
        .setFooter({ text: "يمكنك تغيير القناة في أي وقت بنفس الأمر" });

      await interaction.reply({ embeds: [embed], ephemeral: true });
    }
  } catch (err) {
    console.error("❌ خطأ في التفاعل:", err);
    try {
      const msg = { content: "❌ حدث خطأ غير متوقع.", ephemeral: true };
      if (interaction.replied || interaction.deferred) {
        await interaction.followUp(msg);
      } else {
        await interaction.reply(msg);
      }
    } catch {}
  }
});

client.login(TOKEN);
