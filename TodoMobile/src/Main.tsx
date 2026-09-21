import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View} from 'react-native';
import DateTimePicker, {type DateTimePickerEvent} from '@react-native-community/datetimepicker';
import {api, session, type NewTask, type Priority, type Task, type User} from './api';
import {visibleTasks, type Filter, type Sort} from './taskUtils';

const color = {ink: '#172642', muted: '#8793A8', blue: '#586DEB', bg: '#F5F7FC', white: '#FFFFFF'};
const priorityColors = {low: '#45BBA3', medium: '#E4A746', high: '#E97081'};
const formatDate = (date: Date | string) => new Date(date).toLocaleString(undefined, {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
const message = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong';

function PrimaryButton({title, onPress, disabled}: {title: string; onPress: () => void; disabled?: boolean}) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={[styles.primary, disabled && {opacity: 0.5}]}><Text style={styles.primaryText}>{title}</Text></Pressable>;
}

function AuthScreen({onSuccess}: {onSuccess: (token: string, user: User) => void}) {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || password.length < 8) {setError('Enter a valid email and a password of at least 8 characters.'); return;}
    setBusy(true); setError('');
    try {
      const result = register ? await api.register(email, password) : await api.login(email, password);
      await session.save(result.token);
      onSuccess(result.token, result.user);
    } catch (e) {setError(message(e));} finally {setBusy(false);}
  };
  return <SafeAreaView style={styles.root}><StatusBar barStyle="dark-content" />
    <ScrollView contentContainerStyle={styles.authPage} keyboardShouldPersistTaps="handled">
      <View style={styles.brandIcon}><Text style={{fontSize: 34, color: 'white'}}>✦</Text></View>
      <Text style={styles.brand}>focusflow</Text>
      <Text style={styles.hero}>{register ? 'Make room for focus.' : 'Welcome back.'}</Text>
      <Text style={styles.subtitle}>{register ? 'Your best days start with a clear plan.' : 'A calmer way to get things done.'}</Text>
      <View style={styles.card}>
        <Text style={styles.label}>EMAIL ADDRESS</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="you@example.com" placeholderTextColor={color.muted} />
        <Text style={styles.label}>PASSWORD</Text>
        <TextInput style={styles.input} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete={register ? 'new-password' : 'password'} placeholder="At least 8 characters" placeholderTextColor={color.muted} onSubmitEditing={submit} />
        {!!error && <Text style={styles.error}>{error}</Text>}
        <PrimaryButton title={busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'} onPress={submit} disabled={busy} />
      </View>
      <Pressable style={styles.switch} onPress={() => {setRegister(!register); setError('');}}><Text style={styles.muted}>{register ? 'Already have an account? ' : 'New here? '}<Text style={styles.link}>{register ? 'Sign in' : 'Create an account'}</Text></Text></Pressable>
    </ScrollView>
  </SafeAreaView>;
}

type Picker = 'startDate' | 'startTime' | 'endDate' | 'endTime';
function TaskForm({onSave, onBack}: {onSave: (task: NewTask) => Promise<void>; onBack: () => void}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [start, setStart] = useState(() => new Date(Date.now() + 3600_000));
  const [end, setEnd] = useState(() => new Date(Date.now() + 25 * 3600_000));
  const [priority, setPriority] = useState<Priority>('medium');
  const [picker, setPicker] = useState<Picker | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const picked = (event: DateTimePickerEvent, value?: Date) => {
    const target = picker; setPicker(null);
    if (event.type !== 'set' || !value || !target) return;
    const next = new Date(target.startsWith('start') ? start : end);
    if (target.endsWith('Date')) next.setFullYear(value.getFullYear(), value.getMonth(), value.getDate());
    else next.setHours(value.getHours(), value.getMinutes(), 0, 0);
    if (target.startsWith('start')) setStart(next); else setEnd(next);
  };
  const save = async () => {
    if (!title.trim()) {setError('Give your task a title.'); return;}
    if (end < start) {setError('Deadline must be after the scheduled time.'); return;}
    setError(''); setBusy(true);
    try {await onSave({title: title.trim(), description: description.trim(), scheduledAt: start.toISOString(), deadline: end.toISOString(), priority});}
    catch (e) {setError(message(e)); setBusy(false);}
  };
  const dateRow = (value: Date, prefix: 'start' | 'end') => <View style={styles.row}>
    <Pressable style={styles.dateButton} onPress={() => setPicker(`${prefix}Date`)}><Text style={styles.dateText}>▦  {value.toLocaleDateString()}</Text></Pressable>
    <Pressable style={styles.dateButton} onPress={() => setPicker(`${prefix}Time`)}><Text style={styles.dateText}>◷  {value.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})}</Text></Pressable>
  </View>;
  return <SafeAreaView style={styles.root}><ScrollView contentContainerStyle={styles.formPage} keyboardShouldPersistTaps="handled">
    <Pressable onPress={onBack} style={{marginBottom: 34}}><Text style={styles.link}>‹  Back to tasks</Text></Pressable>
    <Text style={styles.eyebrow}>NEW TASK</Text><Text style={styles.hero}>Plan something great.</Text><Text style={styles.subtitle}>Make it clear, give it a time, and keep moving.</Text>
    <View style={styles.card}>
      <Text style={styles.label}>TASK TITLE</Text><TextInput style={styles.input} value={title} onChangeText={setTitle} maxLength={120} placeholder="What needs to get done?" placeholderTextColor={color.muted} />
      <Text style={styles.label}>DESCRIPTION</Text><TextInput style={[styles.input, {height: 90, paddingTop: 13}]} value={description} onChangeText={setDescription} maxLength={1000} multiline textAlignVertical="top" placeholder="Add a few details (optional)" placeholderTextColor={color.muted} />
      <Text style={styles.label}>SCHEDULED FOR</Text>{dateRow(start, 'start')}
      <Text style={styles.label}>DEADLINE</Text>{dateRow(end, 'end')}
      <Text style={styles.label}>PRIORITY</Text><View style={styles.row}>{(['low', 'medium', 'high'] as Priority[]).map(item => <Pressable key={item} onPress={() => setPriority(item)} style={[styles.priorityButton, priority === item && {borderColor: priorityColors[item], backgroundColor: priorityColors[item] + '22'}]}><View style={[styles.dot, {backgroundColor: priorityColors[item]}]} /><Text style={styles.dateText}>{item}</Text></Pressable>)}</View>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <PrimaryButton title={busy ? 'Creating…' : 'Create task  →'} onPress={save} disabled={busy} />
    </View>
  </ScrollView>{picker && <DateTimePicker value={picker.startsWith('start') ? start : end} mode={picker.endsWith('Date') ? 'date' : 'time'} onChange={picked} />}</SafeAreaView>;
}

function TaskCard({task, onToggle, onDelete}: {task: Task; onToggle: () => void; onDelete: () => void}) {
  const overdue = !task.completed && +new Date(task.deadline) < Date.now();
  return <View style={styles.taskCard}>
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked: task.completed}} onPress={onToggle} style={[styles.checkbox, task.completed && styles.checked]}><Text style={{color: 'white', fontWeight: '800'}}>{task.completed ? '✓' : ''}</Text></Pressable>
    <View style={{flex: 1}}><View style={styles.taskTop}><Text style={[styles.taskTitle, task.completed && {color: color.muted, textDecorationLine: 'line-through'}]}>{task.title}</Text><Pressable accessibilityLabel={`Delete ${task.title}`} onPress={onDelete}><Text style={styles.delete}>×</Text></Pressable></View>
      {!!task.description && <Text style={styles.taskDescription} numberOfLines={2}>{task.description}</Text>}
      <View style={styles.taskMeta}><View style={[styles.tag, {backgroundColor: priorityColors[task.priority] + '22'}]}><View style={[styles.dot, {backgroundColor: priorityColors[task.priority]}]} /><Text style={[styles.tagText, {color: priorityColors[task.priority]}]}>{task.priority}</Text></View><Text style={styles.meta}>◷  {formatDate(task.scheduledAt)}</Text></View>
      <Text style={[styles.meta, {marginTop: 9}, overdue && {color: '#D75B6C'}]}>{task.completed ? 'Completed' : overdue ? 'Overdue' : 'Due'} · {formatDate(task.deadline)}</Text>
    </View>
  </View>;
}

function Dashboard({token, user, onSignOut}: {token: string; user: User; onSignOut: () => void}) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('smart');
  const [composing, setComposing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    try {setTasks((await api.tasks(token)).tasks); setError('');} catch (e) {setError(message(e));}
    finally {setLoading(false); setRefreshing(false);}
  }, [token]);
  useEffect(() => {load();}, [load]);
  const shown = useMemo(() => visibleTasks(tasks, filter, sort), [tasks, filter, sort]);
  const completed = tasks.filter(task => task.completed).length;
  const create = async (task: NewTask) => {const result = await api.create(token, task); setTasks(current => [result.task, ...current]); setComposing(false);};
  const toggle = async (task: Task) => {
    try {const updated = (await api.complete(token, task._id, !task.completed)).task; setTasks(current => current.map(item => item._id === task._id ? updated : item));}
    catch (e) {Alert.alert('Could not update task', message(e));}
  };
  const remove = (task: Task) => Alert.alert('Delete task?', `“${task.title}” will be removed.`, [
    {text: 'Cancel', style: 'cancel'},
    {text: 'Delete', style: 'destructive', onPress: async () => {try {await api.remove(token, task._id); setTasks(current => current.filter(item => item._id !== task._id));} catch (e) {Alert.alert('Could not delete task', message(e));}}},
  ]);
  if (composing) return <TaskForm onSave={create} onBack={() => setComposing(false)} />;
  return <SafeAreaView style={styles.root}><StatusBar barStyle="dark-content" />
    <FlatList data={shown} keyExtractor={task => task._id} contentContainerStyle={styles.list} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[color.blue]} />}
      ListHeaderComponent={<>
        <View style={styles.header}><View><Text style={styles.smallBrand}>✦  focusflow</Text><Text style={styles.caption}>YOUR SPACE TO GET THINGS DONE</Text></View><Pressable accessibilityLabel="Sign out" onPress={onSignOut} style={styles.avatar}><Text style={styles.avatarText}>{user.email[0].toUpperCase()}</Text></Pressable></View>
        <Text style={styles.hero}>Make today count<Text style={styles.link}>.</Text></Text><Text style={styles.subtitle}>One thing at a time, you've got this.</Text>
        <View style={styles.summary}><View><Text style={styles.summaryLabel}>YOUR PROGRESS</Text><Text style={styles.summaryNumber}>{completed}<Text style={styles.summaryTotal}> / {tasks.length}</Text></Text><Text style={styles.summaryCaption}>tasks completed</Text></View><View style={styles.ring}><Text style={styles.ringText}>{tasks.length ? Math.round(completed / tasks.length * 100) : 0}%</Text></View></View>
        <View style={styles.section}><View><Text style={styles.sectionTitle}>My tasks</Text><Text style={styles.muted}>{tasks.length - completed} still on your plate</Text></View><Pressable onPress={() => setComposing(true)} style={styles.newButton}><Text style={styles.newButtonText}>＋  New task</Text></Pressable></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>{(['all', 'today', 'upcoming', 'done'] as Filter[]).map(item => <Pressable key={item} onPress={() => setFilter(item)} style={[styles.filter, filter === item && styles.activeFilter]}><Text style={[styles.filterText, filter === item && {color: color.white}]}>{item[0].toUpperCase() + item.slice(1)}</Text></Pressable>)}</ScrollView>
        <View style={styles.sortRow}><Text style={styles.sortLabel}>SORT BY</Text>{(['smart', 'deadline', 'priority'] as Sort[]).map(item => <Pressable key={item} onPress={() => setSort(item)}><Text style={[styles.sortOption, sort === item && styles.link]}>{item}</Text></Pressable>)}</View>
        {!!error && <Pressable onPress={() => load()}><Text style={styles.error}>{error} Tap to retry.</Text></Pressable>}{loading && <ActivityIndicator color={color.blue} style={{marginTop: 30}} />}
      </>}
      renderItem={({item}) => <TaskCard task={item} onToggle={() => toggle(item)} onDelete={() => remove(item)} />}
      ListEmptyComponent={!loading ? <View style={styles.empty}><Text style={styles.emptyIcon}>✦</Text><Text style={styles.emptyTitle}>A little breathing room.</Text><Text style={styles.emptyText}>{filter === 'all' ? 'Add your first task and start making progress.' : 'Nothing here right now. Try another view.'}</Text></View> : undefined} />
    <Pressable accessibilityLabel="Add task" onPress={() => setComposing(true)} style={styles.fab}><Text style={styles.fabText}>＋</Text></Pressable>
  </SafeAreaView>;
}

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  useEffect(() => {(async () => {try {const saved = await session.load(); if (saved) {const result = await api.me(saved); setToken(saved); setUser(result.user);}} catch {await session.clear();} finally {setBooting(false);}})();}, []);
  if (booting) return <SafeAreaView style={styles.root}><ActivityIndicator color={color.blue} size="large" style={{flex: 1}} /></SafeAreaView>;
  if (!token || !user) return <AuthScreen onSuccess={(value, account) => {setToken(value); setUser(account);}} />;
  return <Dashboard token={token} user={user} onSignOut={async () => {await session.clear(); setToken(null); setUser(null);}} />;
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: color.bg}, authPage: {flexGrow: 1, justifyContent: 'center', padding: 27}, brandIcon: {width: 62, height: 62, borderRadius: 19, backgroundColor: color.blue, alignItems: 'center', justifyContent: 'center', marginBottom: 15}, brand: {fontSize: 23, fontWeight: '800', color: color.ink, marginBottom: 43},
  hero: {fontSize: 30, fontWeight: '800', color: color.ink, letterSpacing: -0.8}, subtitle: {fontSize: 14, color: color.muted, marginTop: 8, marginBottom: 26}, card: {backgroundColor: color.white, borderRadius: 23, padding: 21, elevation: 3},
  label: {color: color.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.4, marginTop: 14, marginBottom: 10}, input: {backgroundColor: color.bg, borderColor: '#E8ECF5', borderWidth: 1, borderRadius: 12, paddingHorizontal: 15, minHeight: 51, color: color.ink, fontSize: 15},
  primary: {backgroundColor: color.blue, borderRadius: 13, minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 23}, primaryText: {color: color.white, fontWeight: '800', fontSize: 15}, switch: {alignItems: 'center', padding: 21}, muted: {color: color.muted, fontSize: 13}, link: {color: color.blue, fontWeight: '800'}, error: {color: '#D65B6D', marginTop: 13, fontSize: 13},
  formPage: {paddingHorizontal: 23, paddingTop: 25, paddingBottom: 40}, eyebrow: {color: color.blue, fontWeight: '800', letterSpacing: 1.5, fontSize: 10, marginBottom: 9}, row: {flexDirection: 'row', gap: 8}, dateButton: {flex: 1, backgroundColor: color.bg, borderRadius: 11, alignItems: 'center', paddingVertical: 14}, dateText: {color: color.ink, fontSize: 12, fontWeight: '700', textTransform: 'capitalize'}, priorityButton: {flex: 1, minHeight: 43, borderRadius: 11, borderWidth: 1, borderColor: '#E8ECF5', flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center'}, dot: {width: 6, height: 6, borderRadius: 3},
  list: {paddingHorizontal: 22, paddingBottom: 110}, header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, marginBottom: 34}, smallBrand: {fontSize: 20, fontWeight: '800', color: color.ink}, caption: {color: color.muted, fontSize: 9, letterSpacing: 1.3, fontWeight: '700', marginTop: 5}, avatar: {width: 42, height: 42, borderRadius: 14, backgroundColor: '#E0E5FF', alignItems: 'center', justifyContent: 'center'}, avatarText: {color: color.blue, fontWeight: '800', fontSize: 18},
  summary: {backgroundColor: '#263A76', borderRadius: 23, padding: 23, marginBottom: 31, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}, summaryLabel: {color: '#B8C5FF', fontSize: 10, letterSpacing: 1.4, fontWeight: '800'}, summaryNumber: {color: color.white, fontSize: 38, fontWeight: '800', marginTop: 6}, summaryTotal: {color: '#B8C5FF', fontSize: 22}, summaryCaption: {color: '#CED6FF', fontSize: 13}, ring: {width: 76, height: 76, borderRadius: 38, borderWidth: 7, borderColor: '#91A4FF', alignItems: 'center', justifyContent: 'center'}, ringText: {color: color.white, fontWeight: '800', fontSize: 15},
  section: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 19}, sectionTitle: {color: color.ink, fontSize: 23, fontWeight: '800'}, newButton: {backgroundColor: color.blue, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12}, newButtonText: {color: color.white, fontSize: 12, fontWeight: '800'}, filters: {gap: 8, paddingBottom: 14}, filter: {backgroundColor: color.white, borderRadius: 10, paddingHorizontal: 17, paddingVertical: 10}, activeFilter: {backgroundColor: color.ink}, filterText: {color: color.muted, fontSize: 12, fontWeight: '700'}, sortRow: {flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 15}, sortLabel: {color: color.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1}, sortOption: {color: color.muted, fontSize: 12, textTransform: 'capitalize'},
  taskCard: {backgroundColor: color.white, borderRadius: 18, padding: 17, marginBottom: 11, flexDirection: 'row', elevation: 1}, checkbox: {width: 23, height: 23, borderRadius: 8, borderWidth: 2, borderColor: '#CAD2E2', marginRight: 13, marginTop: 2, alignItems: 'center', justifyContent: 'center'}, checked: {backgroundColor: color.blue, borderColor: color.blue}, taskTop: {flexDirection: 'row', justifyContent: 'space-between'}, taskTitle: {color: color.ink, fontSize: 15, fontWeight: '800', flex: 1}, delete: {color: '#ACB5C6', fontSize: 24, paddingHorizontal: 7, marginTop: -5}, taskDescription: {color: color.muted, fontSize: 12, lineHeight: 18, marginTop: 5}, taskMeta: {flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 13}, tag: {flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7}, tagText: {fontSize: 10, fontWeight: '800', textTransform: 'capitalize'}, meta: {fontSize: 11, color: color.muted}, empty: {alignItems: 'center', marginTop: 45, paddingHorizontal: 30}, emptyIcon: {fontSize: 38, color: color.blue}, emptyTitle: {fontSize: 19, fontWeight: '800', color: color.ink, marginTop: 12}, emptyText: {color: color.muted, fontSize: 13, textAlign: 'center', marginTop: 8, lineHeight: 20}, fab: {position: 'absolute', right: 24, bottom: 25, width: 56, height: 56, borderRadius: 19, backgroundColor: color.blue, alignItems: 'center', justifyContent: 'center', elevation: 5}, fabText: {fontSize: 27, color: color.white, marginTop: -3},
});
