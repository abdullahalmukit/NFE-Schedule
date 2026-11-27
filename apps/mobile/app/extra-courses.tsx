import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  courseOfferings,
  extraEnrolmentRow,
  fill,
  formatTime,
  localIsoDate,
  offeredCourseIds,
  roomMatches,
  t,
  type MessageKey,
  type Offering,
  type OfferingSession,
} from "@nfe/core";
import {
  Button,
  Card,
  ChoiceChip,
  IconButton,
  Pill,
  Text,
  TextField,
  useTheme,
} from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { str, useRoutineData } from "../src/routine/use-routine-data";
import { newId, queueWrite } from "../src/sync/outbox";
import { runSync } from "../src/sync/runner";
import { useTables } from "../src/sync/use-tables";

type Step = "list" | "course" | "section" | "lab";

/**
 * N-10 Extra courses (ME-1): the student's added courses (remove), and Add →
 * course search → sections offering it with their times → lab group. Saved
 * offline through the outbox; the classes join the routine at once.
 */
export default function ExtraCoursesScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const local = useRoutineData();
  const rows = useTables(["extra_enrolments"]);
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const n = local.names;
  const today = localIsoDate(new Date());
  const semesterId = local.data?.semesterId ?? "";
  const userId = auth.stage === "ready" ? auth.session?.user.id : undefined;

  const [step, setStep] = useState<Step>("list");
  const [query, setQuery] = useState("");
  const [courseId, setCourseId] = useState<string | null>(null);
  const [offering, setOffering] = useState<Offering | null>(null);
  const [labId, setLabId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const mine = useMemo(
    () =>
      (rows?.extra_enrolments ?? []).filter(
        (r) => !r.deleted_at && r.semester_id === semesterId && r.user_id === userId,
      ),
    [rows, semesterId, userId],
  );

  const courses = useMemo(() => {
    if (!local.data) return [];
    const ids = offeredCourseIds(local.data, today);
    return [...ids]
      .map((id) => ({ id, code: n.courseCode(id), title: n.courseTitle(id) }))
      .filter((c) => !query.trim() || roomMatches(`${c.code} ${c.title}`, query))
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  }, [local.data, n, today, query]);

  const offerings = useMemo(
    () =>
      local.data && courseId
        ? courseOfferings(local.data, courseId, today, local.own?.sectionId).sort((a, b) =>
            n.section(a.sectionId).localeCompare(n.section(b.sectionId), undefined, {
              numeric: true,
            }),
          )
        : [],
    [local.data, courseId, today, local.own?.sectionId, n],
  );

  const sessionLine = (s: OfferingSession) =>
    [
      tr(`dayShort.${s.day}` as MessageKey),
      `${formatTime(s.start, "file", locale)}–${formatTime(s.end, "file", locale)}`,
      s.labGroupId ? n.labGroup(s.labGroupId) : "",
    ]
      .filter(Boolean)
      .join(" · ");

  const added = (sectionId: string) =>
    mine.some((r) => r.course_id === courseId && r.section_id === sectionId);

  const reset = () => {
    setStep("list");
    setQuery("");
    setCourseId(null);
    setOffering(null);
    setLabId(null);
    setError("");
  };

  async function save(o: Offering, lab: string | null) {
    if (!userId || !courseId) return;
    const row = {
      id: newId(),
      user_id: userId,
      semester_id: semesterId,
      course_id: courseId,
      section_id: o.sectionId,
      lab_group_id: lab,
    };
    const parsed = extraEnrolmentRow(o).safeParse(row);
    if (!parsed.success) {
      setError(tr((parsed.error.issues[0]?.message ?? "extra.err.section") as MessageKey));
      return;
    }
    await queueWrite("extra_enrolments", "upsert", parsed.data);
    void runSync("refresh");
    reset();
  }

  const pickSection = (o: Offering) => {
    setOffering(o);
    setError("");
    if (o.labGroupIds.length) {
      setLabId(o.labGroupIds.length === 1 ? o.labGroupIds[0]! : null);
      setStep("lab");
    } else void save(o, null);
  };

  const remove = (r: Record<string, unknown>) =>
    Alert.alert(
      tr("ex.remove"),
      fill(tr("ex.removeAsk"), {
        course: n.courseCode(str(r.course_id)),
        section: n.section(str(r.section_id)),
      }),
      [
        { text: tr("ex.cancel"), style: "cancel" },
        {
          text: tr("ex.remove"),
          style: "destructive",
          onPress: () =>
            void queueWrite("extra_enrolments", "delete", { id: str(r.id) }).then(
              () => void runSync("refresh"),
            ),
        },
      ],
    );

  const back = () => {
    if (step === "lab") setStep("section");
    else if (step === "section") setStep("course");
    else if (step === "course") reset();
    else router.back();
  };

  const body = () => {
    if (!userId || local.own === null) {
      return (
        <Card>
          <Text color="textMuted">{tr("ex.guest")}</Text>
        </Card>
      );
    }
    if (!local.data) {
      return (
        <Card>
          <Text color="textMuted">{tr("ex.noSemester")}</Text>
        </Card>
      );
    }

    if (step === "course") {
      return (
        <View style={{ gap: 12 }}>
          <Text variant="heading" header>
            {tr("ex.pickCourse")}
          </Text>
          <TextField
            value={query}
            onChangeText={setQuery}
            label={tr("ex.search")}
            placeholder={tr("ex.search")}
            icon="search"
            shape="pill"
          />
          {courses.length ? (
            <Card padding="none">
              {courses.slice(0, 40).map((c, i, list) => (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  onPress={() => {
                    setCourseId(c.id);
                    setStep("section");
                  }}
                  style={({ pressed }) => ({
                    paddingHorizontal: 16,
                    paddingVertical: 12,
                    backgroundColor: pressed ? theme.color.surfaceRaised : "transparent",
                    borderBottomWidth: i === list.length - 1 ? 0 : 1,
                    borderBottomColor: theme.color.border,
                  })}
                >
                  <Text variant="bodyStrong">{c.code}</Text>
                  {c.title !== c.code ? (
                    <Text variant="small" color="textMuted" numberOfLines={1}>
                      {c.title}
                    </Text>
                  ) : null}
                </Pressable>
              ))}
            </Card>
          ) : (
            <Card>
              <Text color="textMuted">{tr("ex.noCourses")}</Text>
            </Card>
          )}
        </View>
      );
    }

    if (step === "section" && courseId) {
      return (
        <View style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <Text variant="heading" header>
              {tr("ex.pickSection")}
            </Text>
            <Text color="textMuted">
              {n.courseCode(courseId)} · {n.courseTitle(courseId)}
            </Text>
          </View>
          {offerings.length ? (
            offerings.map((o) => {
              const done = added(o.sectionId);
              return (
                <Pressable
                  key={o.sectionId}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: done }}
                  disabled={done}
                  onPress={() => pickSection(o)}
                  style={({ pressed }) => ({
                    gap: 4,
                    padding: 16,
                    borderRadius: theme.radius.card,
                    backgroundColor: pressed ? theme.color.surfaceRaised : theme.color.surface,
                    opacity: done ? 0.6 : 1,
                  })}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text variant="bodyStrong" style={{ flex: 1 }}>
                      {n.section(o.sectionId)}
                    </Text>
                    {done ? <Pill label={tr("ex.added")} tone="accent" size="sm" /> : null}
                  </View>
                  {o.sessions.map((s) => (
                    <Text key={s.slotId} variant="small" color="textMuted">
                      {sessionLine(s)}
                    </Text>
                  ))}
                </Pressable>
              );
            })
          ) : (
            <Card>
              <Text color="textMuted">{tr("ex.noSections")}</Text>
            </Card>
          )}
          {error ? (
            <Text variant="small" color="danger">
              {error}
            </Text>
          ) : null}
        </View>
      );
    }

    if (step === "lab" && offering && courseId) {
      const sessionsOf = (g: string) =>
        offering.sessions.filter((s) => !s.labGroupId || s.labGroupId === g);
      return (
        <View style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <Text variant="heading" header>
              {tr("ex.pickLab")}
            </Text>
            <Text color="textMuted">
              {n.courseCode(courseId)} · {n.section(offering.sectionId)}
            </Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {[...offering.labGroupIds]
              .sort((a, b) => n.labGroup(a).localeCompare(n.labGroup(b)))
              .map((g) => (
                <ChoiceChip
                  key={g}
                  label={n.labGroup(g)}
                  selected={labId === g}
                  onPress={() => setLabId(g)}
                />
              ))}
          </View>
          {labId ? (
            <Card>
              <View style={{ gap: 4 }}>
                {sessionsOf(labId).map((s) => (
                  <Text key={s.slotId} variant="small" color="textMuted">
                    {sessionLine(s)}
                  </Text>
                ))}
              </View>
            </Card>
          ) : null}
          {error ? (
            <Text variant="small" color="danger">
              {error}
            </Text>
          ) : null}
          <Button
            label={tr("ex.save")}
            disabled={!labId}
            onPress={() => void save(offering, labId)}
          />
        </View>
      );
    }

    return (
      <View style={{ gap: 12 }}>
        <Text color="textMuted">{tr("ex.subtitle")}</Text>
        {mine.length ? (
          mine.map((r) => (
            <Card key={str(r.id)}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{n.courseCode(str(r.course_id))}</Text>
                  <Text variant="small" color="textMuted" numberOfLines={1}>
                    {[
                      n.courseTitle(str(r.course_id)),
                      n.section(str(r.section_id)),
                      r.lab_group_id
                        ? fill(tr("onb.labShort"), { g: n.labGroup(str(r.lab_group_id)) })
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
                <Pressable accessibilityRole="button" hitSlop={12} onPress={() => remove(r)}>
                  <Text variant="smallStrong" color="danger">
                    {tr("ex.remove")}
                  </Text>
                </Pressable>
              </View>
            </Card>
          ))
        ) : (
          <Card>
            <Text color="textMuted">{tr("ex.none")}</Text>
          </Card>
        )}
        <Button label={tr("ex.add")} onPress={() => setStep("course")} />
      </View>
    );
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        gap: 20,
        padding: theme.layout.screenPadding,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconButton icon="back" label={tr("rt.back")} onPress={back} />
        <Text variant="heading" header>
          {tr("ex.title")}
        </Text>
      </View>
      {body()}
    </ScrollView>
  );
}
