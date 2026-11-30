import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  academicLists,
  crApplyRules,
  crsOf,
  featureOn,
  fill,
  formatTime,
  localDigits,
  localIsoDate,
  noticesFor,
  postTargets,
  t,
  type AcademicEventRow,
  type MessageKey,
  type NoticeRow,
} from "@nfe/core";
import {
  Button,
  Card,
  ChoiceChip,
  Icon,
  IconButton,
  Text,
  UnderlineTabs,
  useTheme,
  SkeletonCards,
} from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { EventRow } from "../../src/home/event-row";
import { CrContactSheet } from "../../src/academics/cr-contact-sheet";
import { PostActions } from "../../src/academics/post-actions";
import { shortDate } from "../../src/routine/dates";
import { str, useRoutineData } from "../../src/routine/use-routine-data";
import { useSettings } from "../../src/settings/use-settings";
import { useSync } from "../../src/sync/sync-provider";

type Tab = "exams" | "deadlines" | "notices";
type ExamFilter = "quizLab" | "midFinal";

/**
 * Screen 5 Academics (AC-1, AC-3, NT-1): exams (quizzes & labs / mid & final),
 * deadlines and notices for the student's section, lab group and extra
 * courses, with counts; the section's CRs; "+" for CRs and teachers (N-6).
 */
export default function AcademicsTab() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sync = useSync();
  const setting = useSettings();
  const local = useRoutineData();
  const policy = setting("cr.policy");
  const anySemester = !policy.expire_with_semester;
  // Only students apply for CR access; teachers never see the link.
  const canApply =
    auth.stage === "ready" &&
    auth.profile?.account_type === "student" &&
    crApplyRules(policy, featureOn(local.flags, "cr_apply")) !== null;
  const [contactOpen, setContactOpen] = useState(false);
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const n = local.names;
  const own = local.own;
  const today = localIsoDate(new Date());
  const [tab, setTab] = useState<Tab>("exams");
  const [filter, setFilter] = useState<ExamFilter>("quizLab");
  const [open, setOpen] = useState<string | null>(null);

  const semesterId = str(local.semester?.id);
  // FAC-3: a teacher sees exams, deadlines and notices about their own courses.
  const student = own
    ? { ...own, batchId: own.batchId ?? n.batchOfSection(own.sectionId) }
    : local.teaching;
  const lists = useMemo(
    () => (student ? academicLists(local.events, student, today) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [local.events, own, local.teaching, today],
  );
  const notices = useMemo(
    () =>
      student
        ? noticesFor(local.notices as unknown as NoticeRow[], student, new Date().toISOString())
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [local.notices, own, local.teaching],
  );
  const targets = useMemo(
    () =>
      auth.stage === "ready" && local.data
        ? postTargets({
            userId: auth.session?.user.id ?? null,
            facultyId: auth.profile?.faculty_id ?? null,
            semesterId: local.data.semesterId,
            anySemester,
            sectionCrs: local.sectionCrs,
            versions: local.data.versions,
            slots: local.data.slots,
          })
        : [],
    [auth.stage, auth.session, auth.profile, local.data, local.sectionCrs, anySemester],
  );
  // Edit / delete: the author's own notices; exams of sections the user posts to (RLS decides again).
  const userId = auth.session?.user.id ?? null;
  const postsTo = new Set(targets.map((x) => x.sectionId));
  const ownNotice = (x: NoticeRow) =>
    userId !== null && (x as unknown as { author_id?: string }).author_id === userId;

  const crs =
    own && semesterId ? crsOf(local.sectionCrs, own.sectionId, semesterId, anySemester) : [];

  const time = (v: string) => formatTime(v, "file", locale);
  const eventCard = (e: AcademicEventRow) => {
    const [, m, d] = e.date.split("-").map(Number);
    const code = n.courseCode(e.course_id);
    const pills: { label: string; tone?: "warning" | "neutral" }[] = [];
    if (e.in_class_time) pills.push({ label: tr("home.inClassTime"), tone: "warning" });
    else if (e.start_time)
      pills.push({
        label: e.end_time ? `${time(e.start_time)} – ${time(e.end_time)}` : time(e.start_time),
      });
    const syllabus = str((e as unknown as Record<string, unknown>).syllabus);
    if (syllabus) pills.push({ label: fill(tr("ac.syllabus"), { s: syllabus }) });
    if (e.room_id) pills.push({ label: n.room(e.room_id) });
    const manage = postsTo.has(e.section_id);
    const card = (
      <Card key={e.id} padding="md">
        <EventRow
          month={tr(`monthShort.${m}` as MessageKey).toUpperCase()}
          day={localDigits(String(d).padStart(2, "0"), locale)}
          title={`${tr(`ev.kind.${e.kind}` as MessageKey)} · ${e.title}`}
          meta={[
            code,
            e.lab_group_id
              ? fill(tr("teacher.labGroup"), { g: n.labGroup(e.lab_group_id) })
              : e.course_id
                ? n.courseTitle(e.course_id)
                : "",
          ]
            .filter(Boolean)
            .join(" · ")}
          pills={pills}
        />
        {manage && open === e.id ? (
          <PostActions
            table="academic_events"
            id={e.id}
            canEdit
            online={sync.online}
            locale={locale}
          />
        ) : null}
      </Card>
    );
    if (!manage) return card;
    return (
      <Pressable
        key={e.id}
        accessibilityRole="button"
        onPress={() => setOpen(open === e.id ? null : e.id)}
      >
        {card}
      </Pressable>
    );
  };

  const scopeLabel = (x: NoticeRow) => {
    switch (x.scope) {
      case "department":
        return tr("ac.scope.department");
      case "batch":
        return fill(tr("ac.scope.batch"), { batch: n.batch(x.batch_id) });
      case "section":
        return n.section(x.section_id);
      case "lab_group":
        return x.section_id
          ? n.slotGroup({ section_id: x.section_id, lab_group_id: x.lab_group_id })
          : "";
      case "course":
        return [n.courseCode(x.course_id), n.section(x.section_id)].filter(Boolean).join(" · ");
    }
  };

  const body = () => {
    if (!local.loaded) return <SkeletonCards />;
    if (auth.stage !== "ready") {
      return (
        <Card>
          <View style={{ gap: 12 }}>
            <Text color="textMuted">{tr("ac.signIn")}</Text>
            {auth.stage === "guest" ? (
              <Button label={tr("home.signIn")} onPress={() => void auth.leaveGuest()} />
            ) : null}
          </View>
        </Card>
      );
    }
    if (!student || !lists) {
      return (
        <Card>
          <Text color="textMuted">{tr("ac.pickSection")}</Text>
        </Card>
      );
    }
    const empty = (key: MessageKey) => (
      <Text color="textMuted" style={{ textAlign: "center", marginTop: 8 }}>
        {tr(key)}
      </Text>
    );
    if (tab === "exams") {
      const rows = filter === "quizLab" ? lists.quizzesLabs : lists.midFinal;
      return (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <ChoiceChip
              shape="pill"
              label={tr("ac.quizLab")}
              selected={filter === "quizLab"}
              onPress={() => setFilter("quizLab")}
            />
            <ChoiceChip
              shape="pill"
              label={tr("ac.midFinal")}
              selected={filter === "midFinal"}
              onPress={() => setFilter("midFinal")}
            />
          </View>
          {rows.length ? rows.map(eventCard) : empty("ac.empty.exams")}
        </View>
      );
    }
    if (tab === "deadlines") {
      return (
        <View style={{ gap: 12 }}>
          {lists.deadlines.length ? lists.deadlines.map(eventCard) : empty("ac.empty.deadlines")}
        </View>
      );
    }
    return (
      <View style={{ gap: 12 }}>
        {notices.length
          ? notices.map((x) => (
              <Pressable
                key={x.id}
                accessibilityRole="button"
                onPress={() => setOpen(open === x.id ? null : x.id)}
              >
                <Card padding="md">
                  <View style={{ gap: 4 }}>
                    <Text variant="bodyStrong">{x.title}</Text>
                    <Text variant="small" color="textMuted">
                      {[
                        x.pinned ? tr("ac.pinned") : null,
                        tr(`ac.by.${x.author_role}` as MessageKey),
                        scopeLabel(x),
                        shortDate(localIsoDate(new Date(x.published_at)), locale),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                    <Text numberOfLines={open === x.id ? undefined : 3}>{x.body}</Text>
                    {open === x.id && ownNotice(x) ? (
                      <PostActions
                        table="notices"
                        id={x.id}
                        canEdit={x.section_id !== null && postsTo.has(x.section_id)}
                        online={sync.online}
                        locale={locale}
                      />
                    ) : null}
                  </View>
                </Card>
              </Pressable>
            ))
          : empty("ac.empty.notices")}
      </View>
    );
  };

  const exams = lists ? lists.quizzesLabs.length + lists.midFinal.length : undefined;

  return (
    <ScrollView
      refreshControl={
        <RefreshControl
          refreshing={sync.syncing}
          onRefresh={() => void sync.refresh()}
          tintColor={theme.color.accent}
        />
      }
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        gap: 20,
        padding: theme.layout.screenPadding,
        paddingTop: insets.top + 16,
        paddingBottom: 24,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Text variant="display" header>
            {tr("tab.academics")}
          </Text>
          <Text color="textMuted">{tr("ac.subtitle")}</Text>
        </View>
        {targets.length ? (
          <IconButton icon="plus" label={tr("ac.post")} onPress={() => router.push("/post")} />
        ) : null}
      </View>

      <UnderlineTabs<Tab>
        tabs={[
          { value: "exams", label: tr("ac.tab.exams"), count: exams },
          { value: "deadlines", label: tr("ac.tab.deadlines"), count: lists?.deadlines.length },
          {
            value: "notices",
            label: tr("ac.tab.notices"),
            count: lists ? notices.length : undefined,
          },
        ]}
        value={tab}
        onChange={setTab}
      />

      {body()}

      {own && auth.stage === "ready" ? (
        <Card padding="md">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 }}>
            <Icon name="users" size={24} color={theme.color.accent} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">
                {fill(tr("ac.yourCrs"), { section: n.section(own.sectionId) })}
              </Text>
              <Text variant="small" color="textMuted">
                {crs.length ? crs.map((c) => c.full_name || "—").join(" · ") : tr("ac.noCr")}
              </Text>
            </View>
            {crs.some((c) => c.phone) ? (
              <Pressable accessibilityRole="button" onPress={() => setContactOpen(true)}>
                <Text variant="bodyStrong" color="accent">
                  {tr("ac.contact")}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Card>
      ) : null}

      {canApply && auth.stage === "ready" ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push("/apply-cr")}
          style={{ alignSelf: "center" }}
        >
          <Text color="textMuted" style={{ textAlign: "center" }}>
            {tr("ac.applyPrompt")}{" "}
            <Text variant="bodyStrong" color="accent">
              {tr("ac.applyLink")}
            </Text>
          </Text>
        </Pressable>
      ) : null}

      <CrContactSheet
        crs={crs}
        visible={contactOpen}
        locale={locale}
        onClose={() => setContactOpen(false)}
      />
    </ScrollView>
  );
}
