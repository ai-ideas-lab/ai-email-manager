import React, { useState } from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Container,
  Box,
  Paper,
  Tabs,
  Tab,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  CircularProgress,
  Grid,
  Card,
  CardContent,
  Chip
} from '@mui/material';
import { Email, Assignment, Person, Refresh, Add } from '@mui/icons-material';

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
      {...other}
    >
      {value === index && <Box p={3}>{children}</Box>}
    </div>
  );
}

function App() {
  const [tabValue, setTabValue] = useState(0);
  const [emails, setEmails] = useState([]);
  const [actionItems, setActionItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [user, setUser] = useState(null);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    
    const formData = new FormData(event.target as HTMLFormElement);
    
    try {
      const response = await fetch('/api/users/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: formData.get('email'),
          password: formData.get('password')
        })
      });

      const data = await response.json();
      
      if (data.success) {
        localStorage.setItem('token', data.token);
        setUser(data.user);
        setSuccess('登录成功！');
        // 刷新数据
        fetchEmails();
        fetchActionItems();
      } else {
        setError(data.error || '登录失败');
      }
    } catch (err) {
      setError('登录失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const fetchEmails = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/emails', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      const data = await response.json();
      if (data.success) {
        setEmails(data.emails);
      }
    } catch (err) {
      setError('获取邮件列表失败');
    } finally {
      setLoading(false);
    }
  };

  const fetchActionItems = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/actions', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      const data = await response.json();
      if (data.success) {
        setActionItems(data.actionItems);
      }
    } catch (err) {
      setError('获取行动项列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSyncEmails = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/emails/sync', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      const data = await response.json();
      if (data.success) {
        setSuccess(data.message);
        fetchEmails();
      }
    } catch (err) {
      setError('邮件同步失败');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    // 检查是否已登录
    const token = localStorage.getItem('token');
    if (token) {
      // 可以在这里验证token并获取用户信息
      fetchEmails();
      fetchActionItems();
    }
  }, []);

  return (
    <Box sx={{ flexGrow: 1 }}>
      <AppBar position="static">
        <Toolbar>
          <Email sx={{ mr: 2 }} />
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            AI Email Manager
          </Typography>
          {user ? (
            <Button color="inherit">
              <Person sx={{ mr: 1 }} />
              {user.name}
            </Button>
          ) : null}
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ mt: 4 }}>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {success}
          </Alert>
        )}

        {!user ? (
          <Paper sx={{ p: 4, maxWidth: 400, mx: 'auto', mt: 4 }}>
            <Typography variant="h4" component="h1" gutterBottom>
              登录
            </Typography>
            <form onSubmit={handleLogin}>
              <TextField
                margin="normal"
                required
                fullWidth
                label="邮箱"
                name="email"
                type="email"
                autoComplete="email"
              />
              <TextField
                margin="normal"
                required
                fullWidth
                label="密码"
                name="password"
                type="password"
                autoComplete="current-password"
              />
              <Button
                type="submit"
                fullWidth
                variant="contained"
                disabled={loading}
                sx={{ mt: 3, mb: 2 }}
              >
                {loading ? <CircularProgress size={24} /> : '登录'}
              </Button>
            </form>
          </Paper>
        ) : (
          <Paper sx={{ width: '100%', mb: 3 }}>
            <Tabs
              value={tabValue}
              onChange={handleTabChange}
              aria-label="email tabs"
            >
              <Tab label="邮件管理" icon={<Email />} iconPosition="start" />
              <Tab label="行动项" icon={<Assignment />} iconPosition="start" />
              <Tab label="设置" icon={<Person />} iconPosition="start" />
            </Tabs>
          </Paper>

          <TabPanel value={tabValue} index={0}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
              <Typography variant="h5">我的邮件</Typography>
              <Button
                variant="contained"
                onClick={handleSyncEmails}
                disabled={loading}
                startIcon={<Refresh />}
              >
                {loading ? '同步中...' : '同步邮件'}
              </Button>
            </Box>

            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                <CircularProgress />
              </Box>
            ) : (
              <Box>
                {emails.length === 0 ? (
                  <Paper sx={{ p: 4, textAlign: 'center' }}>
                    <Typography color="textSecondary">
                      还没有邮件，点击"同步邮件"开始
                    </Typography>
                  </Paper>
                ) : (
                  <Grid container spacing={2}>
                    {emails.map((email: any) => (
                      <Grid item xs={12} md={6} key={email.id}>
                        <Card>
                          <CardContent>
                            <Typography variant="h6">{email.subject}</Typography>
                            <Typography variant="body2" color="textSecondary">
                              {email.from}
                            </Typography>
                            <Typography variant="body2" sx={{ mt: 1 }}>
                              {email.body?.substring(0, 100)}...
                            </Typography>
                            {email.category && (
                              <Chip
                                label={email.category.name}
                                size="small"
                                sx={{ mt: 1 }}
                                color="primary"
                              />
                            )}
                            {email.actionItems.length > 0 && (
                              <Box sx={{ mt: 2 }}>
                                <Typography variant="body2" color="textSecondary">
                                  行动项 ({email.actionItems.length})
                                </Typography>
                              </Box>
                            )}
                          </CardContent>
                        </Card>
                      </Grid>
                    ))}
                  </Grid>
                )}
              </Box>
            )}
          </TabPanel>

          <TabPanel value={tabValue} index={1}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
              <Typography variant="h5">行动项</Typography>
              <Button
                variant="contained"
                startIcon={<Add />}
              >
                创建行动项
              </Button>
            </Box>

            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                <CircularProgress />
              </Box>
            ) : (
              <Box>
                {actionItems.length === 0 ? (
                  <Paper sx={{ p: 4, textAlign: 'center' }}>
                    <Typography color="textSecondary">
                      还没有行动项，从邮件中提取或手动创建
                    </Typography>
                  </Paper>
                ) : (
                  <Grid container spacing={2}>
                    {actionItems.map((item: any) => (
                      <Grid item xs={12} md={6} key={item.id}>
                        <Card>
                          <CardContent>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <Typography variant="h6">{item.title}</Typography>
                              <Chip
                                label={item.priority}
                                size="small"
                                color={item.priority === 'URGENT' ? 'error' : 
                                       item.priority === 'HIGH' ? 'warning' : 'default'}
                              />
                            </Box>
                            {item.description && (
                              <Typography variant="body2" sx={{ mt: 1 }}>
                                {item.description}
                              </Typography>
                            )}
                            {item.dueDate && (
                              <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                                截止: {new Date(item.dueDate).toLocaleDateString()}
                              </Typography>
                            )}
                            <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                              来源: {item.email?.subject}
                            </Typography>
                          </CardContent>
                        </Card>
                      </Grid>
                    ))}
                  </Grid>
                )}
              </Box>
            )}
          </TabPanel>

          <TabPanel value={tabValue} index={2}>
            <Typography variant="h5" sx={{ mb: 3 }}>设置</Typography>
            <Paper sx={{ p: 4 }}>
              <Typography color="textSecondary">
                用户设置和偏好配置功能开发中...
              </Typography>
            </Paper>
          </TabPanel>
        )}
      </Container>
    </Box>
  );
}

export default App;