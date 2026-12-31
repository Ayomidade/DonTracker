import { useCallback, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import * as Clipboard from 'expo-clipboard';
import { Share } from 'react-native';
import { AppText, Avatar, Button, Card, Screen } from '../src/components';
import {
  changeRole,
  leaveCircle,
  newInvite,
  removeMember,
  viewCircle,
  type Circle,
  type CircleMember,
} from '../src/services/circlesApi';
import { useAuth } from '../src/store/AuthContext';

function memberId(member: CircleMember) {
  return typeof member.user === 'string' ? member.user : member.user._id;
}

function memberName(member: CircleMember) {
  return typeof member.user === 'string' ? member.user : member.user.name;
}

function memberAvatar(member: CircleMember) {
  return typeof member.user === 'string' ? undefined : member.user.avatar;
}

export default function CircleDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const circleId = id || '';
  const { token, user } = useAuth();
  const router = useRouter();
  const [circle, setCircle] = useState<Circle | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const network = await NetInfo.fetch();
    if (!network.isConnected) {
      setError('You are offline. Check your connection and try again.');
      setLoading(false);
      return;
    }
    if (!token) return;
    try {
      const response = await viewCircle(token, circleId);
      setCircle(response.data?.circle || null);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not load circle');
    } finally {
      setLoading(false);
    }
  }, [circleId, token]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function refreshInvite() {
    if (!token) return;
    try {
      const response = await newInvite(token, circleId);
      if (response.data) setCircle((current) => current ? { ...current, inviteCode: response.data!.inviteCode, inviteExpiresAt: response.data!.inviteExpiresAt } : current);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not create invite');
    }
  }

  async function manageMember(member: CircleMember, action: 'admin' | 'member' | 'remove') {
    if (!token) return;
    const idToManage = memberId(member);
    Alert.alert(
      action === 'remove' ? 'Remove member?' : 'Change role?',
      action === 'remove' ? `Remove ${memberName(member)} from this circle?` : `Set ${memberName(member)} as ${action}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: action === 'remove' ? 'Remove' : 'Confirm',
          style: action === 'remove' ? 'destructive' : 'default',
          onPress: async () => {
            try {
              if (action === 'remove') await removeMember(token, circleId, idToManage);
              else await changeRole(token, circleId, idToManage, action);
              await load();
            } catch (requestError) {
              setError(requestError instanceof Error ? requestError.message : 'Could not update member');
            }
          },
        },
      ],
    );
  }

  async function leave() {
    if (!token) return;
    Alert.alert('Leave circle?', 'You will lose access to this circle.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: async () => {
        try {
          await leaveCircle(token, circleId);
          router.replace('/(signed-in)/circle');
        } catch (requestError) {
          setError(requestError instanceof Error ? requestError.message : 'Could not leave circle');
        }
      } },
    ]);
  }

  const currentMember = circle?.members.find((member) => memberId(member) === user?.id);
  const isAdmin = currentMember?.role === 'admin';

  return (
    <Screen>
      <View className="mb-4">
        <Button title="Back" variant="secondary" onPress={() => router.back()} />
      </View>
      {loading ? <AppText tone="muted">Loading circle...</AppText> : null}
      {error ? <AppText tone="danger">{error}</AppText> : null}
      {circle ? (
        <>
          <AppText variant="title">{circle.name}</AppText>
          <Card>
            <AppText variant="titleSm">Invite</AppText>
            <AppText className="mt-2">{circle.inviteCode}</AppText>
            <View className="mt-4 gap-3">
              <Button title="Copy" onPress={() => Clipboard.setStringAsync(circle.inviteCode)} />
              <Button title="Share" variant="secondary" onPress={() => Share.share({ message: `Join my DonReach circle with code ${circle.inviteCode}` })} />
              {isAdmin ? <Button title="New invite code" variant="secondary" onPress={refreshInvite} /> : null}
            </View>
          </Card>
          <View className="h-5" />
          <Card>
            <AppText variant="titleSm">Members</AppText>
            {circle.members.map((member) => (
              <View key={memberId(member)} className="mt-4 border-t border-border pt-4">
                <View className="flex-row items-center gap-3">
                  <Avatar name={memberName(member)} uri={memberAvatar(member)} size={44} />
                  <View>
                    <AppText>{memberName(member)}</AppText>
                    <AppText tone="muted" variant="caption" className="mt-1">{member.role}</AppText>
                  </View>
                </View>
                {isAdmin && memberId(member) !== user?.id ? (
                  <View className="mt-3 gap-2">
                    <Button title={member.role === 'admin' ? 'Make member' : 'Make admin'} variant="secondary" onPress={() => manageMember(member, member.role === 'admin' ? 'member' : 'admin')} />
                    <Button title="Remove" variant="danger" onPress={() => manageMember(member, 'remove')} />
                  </View>
                ) : null}
              </View>
            ))}
          </Card>
          <View className="mt-5">
            <Button title="Leave circle" variant="danger" onPress={leave} />
          </View>
        </>
      ) : null}
    </Screen>
  );
}
