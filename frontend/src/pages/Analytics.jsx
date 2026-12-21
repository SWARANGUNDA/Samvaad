import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip
} from 'recharts';
import { FiEye, FiHeart, FiMessageCircle, FiSend, FiTrendingUp, FiGrid } from 'react-icons/fi';
import { apiFetch, formatCount, getMediaUrl } from '../config/api';
import { useTheme } from '../context/ThemeContext';
import { Spinner, EmptyState } from '../components/ui/Feedback';
import Button from '../components/ui/Button';

const RANGES = [
    [7, '7 days'],
    [14, '14 days'],
    [30, '30 days']
];

export default function Analytics() {
    const { isDark } = useTheme();
    const [days, setDays] = useState(7);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = () => {
        setLoading(true);
        setError('');
        apiFetch(`/analytics/posts?days=${days}`)
            .then((res) => setData(res))
            .catch((err) => setError(err.message || 'Could not load analytics'))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [days]);

    const gridStroke = isDark ? '#272b35' : '#e6e4dc';
    const tickColor = isDark ? '#9ca3af' : '#68665f';
    const tooltipStyle = {
        backgroundColor: isDark ? '#242133' : '#fffdf8',
        border: `1px solid ${gridStroke}`,
        borderRadius: 12,
        color: isDark ? '#f8f4ed' : '#1b1714',
        fontSize: 12
    };
    const tooltipItemStyle = { color: isDark ? '#f8f4ed' : '#1b1714' };
    const tooltipLabelStyle = { color: isDark ? '#b6aec8' : '#5c5247', fontWeight: 700 };

    const summary = data?.summary || {};
    const dailyData = (data?.dailyData || []).map((d) => ({
        ...d,
        label: new Date(`${d.date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    }));

    const statCards = [
        { label: 'Total Views', value: summary.totalViews, icon: FiEye, tone: 'bg-teal-fill text-white' },
        { label: 'Sparks', value: summary.totalLikes, icon: FiHeart, tone: 'bg-accent-fill text-white' },
        { label: 'Dialogues', value: summary.totalComments, icon: FiMessageCircle, tone: 'bg-plum-fill text-white' },
        { label: 'Passed On', value: summary.totalShares, icon: FiSend, tone: 'bg-amber-fill text-[#1b1714]' },
        { label: 'Pulse Rate', value: `${summary.engagementRate || 0}%`, icon: FiTrendingUp, tone: 'bg-vinyl text-[#fbbf24] border-2 border-vinyl-border', raw: true },
        { label: 'Works', value: summary.totalPosts, icon: FiGrid, tone: 'bg-surface text-ink border-2 border-line' }
    ];

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="font-display text-2xl font-bold tracking-tight">Creator Analytics</h1>
                    <p className="text-sm text-muted">Track real reach, engagement, and top-performing content</p>
                </div>
                <div className="inline-flex p-1 rounded-xl bg-subtle border border-line self-start">
                    {RANGES.map(([val, label]) => (
                        <button
                            key={val}
                            type="button"
                            onClick={() => setDays(val)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                                days === val ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            {error && (
                <div className="rounded-2xl bg-rose-soft border border-rose/25 px-4 py-3 text-sm text-rose flex items-center justify-between">
                    <span>{error}</span>
                    <Button size="sm" variant="outline" onClick={load}>Retry</Button>
                </div>
            )}

            {loading ? (
                <Spinner label="Crunching your stats..." />
            ) : !summary.totalPosts && !error ? (
                <EmptyState
                    icon={<FiTrendingUp />}
                    title="No analytics data yet"
                    description="Publish a post or reel to start tracking real views, likes, comments, and shares."
                />
            ) : (
                <>
                    {/* KPI Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                        {statCards.map((card) => {
                            const Icon = card.icon;
                            return (
                                <div key={card.label} className={`rounded-[26px] p-4 sticker-shadow ${card.tone}`}>
                                    <div className="w-9 h-9 rounded-xl bg-black/10 flex items-center justify-center mb-3">
                                        <Icon className="w-4 h-4" />
                                    </div>
                                    <p className="font-display text-2xl font-bold leading-none">
                                        {card.raw ? card.value : formatCount(card.value || 0)}
                                    </p>
                                    <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-80 mt-1.5">{card.label}</p>
                                </div>
                            );
                        })}
                    </div>

                    {/* Charts */}
                    <div className="grid lg:grid-cols-2 gap-5">
                        <div className="rounded-3xl bg-surface border border-line p-5 card-shadow">
                            <h2 className="text-sm font-bold text-ink mb-4">Daily Views & Likes</h2>
                            <div className="h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={dailyData}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                                        <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
                                        <YAxis allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} />
                                        <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipItemStyle} labelStyle={tooltipLabelStyle} />
                                        <Area type="monotone" dataKey="views" stroke={isDark ? '#2dd4bf' : '#00726f'} fill={isDark ? '#2dd4bf' : '#00726f'} fillOpacity={0.22} strokeWidth={2.5} />
                                        <Area type="monotone" dataKey="likes" stroke={isDark ? '#ff7f5c' : '#d93e1b'} fill={isDark ? '#ff7f5c' : '#d93e1b'} fillOpacity={0.18} strokeWidth={2.5} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="rounded-3xl bg-surface border-2 border-line p-5 card-shadow">
                            <h2 className="text-sm font-bold text-ink mb-4">Dialogues & Passed On</h2>
                            <div className="h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={dailyData}>
                                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                                        <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11 }} />
                                        <YAxis allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} />
                                        <Tooltip contentStyle={tooltipStyle} itemStyle={tooltipItemStyle} labelStyle={tooltipLabelStyle} />
                                        <Bar dataKey="comments" fill={isDark ? '#a78bfa' : '#6d28d9'} radius={[8, 8, 0, 0]} />
                                        <Bar dataKey="shares" fill="#f59e0b" radius={[8, 8, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>

                    {/* Top Posts Table */}
                    {data?.topPosts?.length > 0 && (
                        <div className="rounded-3xl bg-surface border border-line overflow-hidden card-shadow">
                            <div className="px-5 py-4 border-b border-line">
                                <h2 className="text-sm font-bold text-ink">Top Performing Posts</h2>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-subtle/60 text-xs font-semibold text-muted uppercase tracking-wider">
                                        <tr>
                                            <th className="px-5 py-3">Post</th>
                                            <th className="px-4 py-3">Category</th>
                                            <th className="px-4 py-3 text-right">Views</th>
                                            <th className="px-4 py-3 text-right">Likes</th>
                                            <th className="px-4 py-3 text-right">Comments</th>
                                            <th className="px-5 py-3 text-right">Shares</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-line">
                                        {data.topPosts.map((p) => {
                                            const thumb = getMediaUrl(p.mediaUrl);
                                            return (
                                                <tr key={p.id} className="hover:bg-subtle/40 transition">
                                                    <td className="px-5 py-3">
                                                        <Link to={`/post/${p.id}`} className="flex items-center gap-3 min-w-[200px]">
                                                            {thumb && p.mediaType === 'image' ? (
                                                                <img src={thumb} alt="" className="w-10 h-10 rounded-xl object-cover shrink-0 border border-line" />
                                                            ) : (
                                                                <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0 text-xs font-bold uppercase">
                                                                    {p.category.slice(0, 2)}
                                                                </div>
                                                            )}
                                                            <span className="font-medium text-ink truncate max-w-[260px]">
                                                                {p.caption}
                                                            </span>
                                                        </Link>
                                                    </td>
                                                    <td className="px-4 py-3 capitalize text-muted">{p.category}</td>
                                                    <td className="px-4 py-3 text-right font-semibold">{formatCount(p.viewsCount)}</td>
                                                    <td className="px-4 py-3 text-right font-semibold text-rose">{formatCount(p.likesCount)}</td>
                                                    <td className="px-4 py-3 text-right font-semibold">{formatCount(p.commentsCount)}</td>
                                                    <td className="px-5 py-3 text-right font-semibold text-success">{formatCount(p.sharesCount)}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
